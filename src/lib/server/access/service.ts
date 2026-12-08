// Administration of classifications, roles, section access, exceptions, and the audit log reader.
// Callers have already checked the permission (guard() in the route). Business rules are enforced here.
import { and, asc, count, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { auditLog } from '../db/schema.js';
import { writeAudit } from '../audit.js';
import {
	classification,
	classificationSection,
	member,
	memberRole,
	memberSectionGrant,
	permission,
	role,
	rolePermission,
	section
} from '../db/identity-schema.js';
import { DomainError } from '../members/errors.js';
import { canManageRole } from '../authz/rules.js';
import { openSections } from '../authz/decide.js';
import {
	diffKeys,
	isLockedRole,
	isTwoFactorLocked,
	slugify,
	uniqueKey,
	validateName,
	validateReason
} from './policy.js';

export type AccessActor = {
	memberId: string;
	ip: string | null;
	permissions: ReadonlySet<string>;
	sections: ReadonlySet<string>;
};
const audit = (
	a: AccessActor,
	action: string,
	targetType: string,
	targetId: string,
	detail: Record<string, unknown>,
	tx: Pick<Db, 'insert'>
) =>
	writeAudit(
		{ actorMemberId: a.memberId, action, targetType, targetId, detail, ipAddress: a.ip },
		tx
	);

const NEEDS_CONFIRM = (n: number) =>
	`This changes access for ${n} member${n === 1 ? '' : 's'}. Tick the confirmation box to continue.`;

// ============================================================ sections
export async function listSections(db: Db) {
	return db.select().from(section).orderBy(asc(section.sortOrder));
}

// ============================================================ classifications
export async function listClassificationsAdmin(db: Db) {
	const rows = await db
		.select()
		.from(classification)
		.orderBy(asc(classification.sortOrder), asc(classification.name));
	const counts = await db
		.select({ id: member.classificationId, n: count() })
		.from(member)
		.groupBy(member.classificationId);
	return rows.map((r) => ({ ...r, memberCount: counts.find((c) => c.id === r.id)?.n ?? 0 }));
}

export async function getClassification(db: Db, id: string) {
	const [row] = await db.select().from(classification).where(eq(classification.id, id)).limit(1);
	if (!row) return null;
	const [c] = await db.select({ n: count() }).from(member).where(eq(member.classificationId, id));
	const sections = await db
		.select({ key: classificationSection.sectionKey })
		.from(classificationSection)
		.where(eq(classificationSection.classificationId, id));
	return { ...row, memberCount: c?.n ?? 0, sectionKeys: sections.map((s) => s.key) };
}

async function assertUniqueClassificationName(db: Db, name: string, exceptId?: string) {
	const rows = await db
		.select({ id: classification.id })
		.from(classification)
		.where(sql`lower(${classification.name}) = ${name.toLowerCase()}`);
	if (rows.some((r) => r.id !== exceptId))
		throw new DomainError('A classification with that name already exists.');
}

export async function createClassification(
	db: Db,
	actor: AccessActor,
	input: { name: string; description: string; requires2fa: boolean }
) {
	const name = input.name.trim();
	const bad = validateName(name);
	if (bad) throw new DomainError(bad);
	await assertUniqueClassificationName(db, name);
	const keys = (await db.select({ key: classification.key }).from(classification)).map(
		(k) => k.key
	);
	const key = uniqueKey(slugify(name), keys);
	return db.transaction(async (tx) => {
		const [max] = await tx
			.select({ m: sql<number>`coalesce(max(${classification.sortOrder}), 0)` })
			.from(classification);
		const [row] = await tx
			.insert(classification)
			.values({
				key,
				name,
				description: input.description.trim().slice(0, 300),
				requires2fa: input.requires2fa,
				sortOrder: (max?.m ?? 0) + 1
			})
			.returning({ id: classification.id });
		await audit(
			actor,
			'classification.created',
			'classification',
			row.id,
			{ key, name, requires2fa: input.requires2fa },
			tx
		);
		return row.id;
	});
}

export async function updateClassification(
	db: Db,
	actor: AccessActor,
	id: string,
	input: { name: string; description: string; requires2fa: boolean; confirmed: boolean }
) {
	const cur = await getClassification(db, id);
	if (!cur) throw new DomainError('Classification not found.');
	const name = input.name.trim();
	const bad = validateName(name);
	if (bad) throw new DomainError(bad);
	await assertUniqueClassificationName(db, name, id);
	const flagChanged = input.requires2fa !== cur.requires2fa;
	if (flagChanged && cur.memberCount > 0 && !input.confirmed)
		throw new DomainError(NEEDS_CONFIRM(cur.memberCount));
	await db.transaction(async (tx) => {
		await tx
			.update(classification)
			.set({
				name,
				description: input.description.trim().slice(0, 300),
				requires2fa: input.requires2fa
			})
			.where(eq(classification.id, id));
		await audit(
			actor,
			'classification.updated',
			'classification',
			id,
			{
				before: { name: cur.name, description: cur.description, requires2fa: cur.requires2fa },
				after: {
					name,
					description: input.description.trim().slice(0, 300),
					requires2fa: input.requires2fa
				},
				membersAffectedBy2faChange: flagChanged ? cur.memberCount : 0
			},
			tx
		);
	});
}

export async function setClassificationSections(
	db: Db,
	actor: AccessActor,
	id: string,
	wanted: string[],
	confirmed: boolean
) {
	const cur = await getClassification(db, id);
	if (!cur) throw new DomainError('Classification not found.');
	const known = new Set((await listSections(db)).map((s) => s.key));
	if (wanted.some((k) => !known.has(k)))
		throw new DomainError('One of the chosen sections does not exist.');
	const { added, removed } = diffKeys(cur.sectionKeys, wanted);
	if (added.length === 0 && removed.length === 0) return;
	if (removed.length > 0 && cur.memberCount > 0 && !confirmed)
		throw new DomainError(NEEDS_CONFIRM(cur.memberCount));
	await db.transaction(async (tx) => {
		for (const k of removed)
			await tx
				.delete(classificationSection)
				.where(
					and(
						eq(classificationSection.classificationId, id),
						eq(classificationSection.sectionKey, k)
					)
				);
		if (added.length)
			await tx
				.insert(classificationSection)
				.values(added.map((k) => ({ classificationId: id, sectionKey: k })));
		await audit(
			actor,
			'classification.section_access_changed',
			'classification',
			id,
			{ added, removed, members: cur.memberCount },
			tx
		);
	});
}

export async function retireClassification(db: Db, actor: AccessActor, id: string) {
	const cur = await getClassification(db, id);
	if (!cur) throw new DomainError('Classification not found.');
	if (cur.isSystem) throw new DomainError('This classification is built in and cannot be retired.');
	if (cur.retiredAt) throw new DomainError('Already retired.');
	if (cur.memberCount > 0)
		throw new DomainError(
			`${cur.memberCount} member${cur.memberCount === 1 ? ' still has' : 's still have'} this classification. Move them to another classification first.`
		);
	await db.transaction(async (tx) => {
		await tx.update(classification).set({ retiredAt: new Date() }).where(eq(classification.id, id));
		await audit(actor, 'classification.retired', 'classification', id, { name: cur.name }, tx);
	});
}

export async function restoreClassification(db: Db, actor: AccessActor, id: string) {
	const cur = await getClassification(db, id);
	if (!cur) throw new DomainError('Classification not found.');
	if (!cur.retiredAt) throw new DomainError('That classification is not retired.');
	await db.transaction(async (tx) => {
		await tx.update(classification).set({ retiredAt: null }).where(eq(classification.id, id));
		await audit(actor, 'classification.restored', 'classification', id, { name: cur.name }, tx);
	});
}

// ============================================================ roles and permissions
export async function listPermissionCatalogue(db: Db) {
	return db.select().from(permission).orderBy(asc(permission.key));
}

export async function listRolesAdmin(db: Db) {
	const roles = await db.select().from(role).orderBy(asc(role.name));
	const holders = await db
		.select({ id: memberRole.roleId, n: count() })
		.from(memberRole)
		.groupBy(memberRole.roleId);
	const perms = await db.select().from(rolePermission);
	return roles.map((r) => ({
		...r,
		holderCount: holders.find((h) => h.id === r.id)?.n ?? 0,
		permissionCount: perms.filter((p) => p.roleId === r.id).length
	}));
}

export async function getRole(db: Db, id: string) {
	const [row] = await db.select().from(role).where(eq(role.id, id)).limit(1);
	if (!row) return null;
	const perms = await db
		.select({ key: rolePermission.permissionKey })
		.from(rolePermission)
		.where(eq(rolePermission.roleId, id));
	const holders = await db
		.select({
			memberId: member.id,
			firstName: member.firstName,
			lastName: member.lastName,
			status: member.status
		})
		.from(memberRole)
		.innerJoin(member, eq(memberRole.memberId, member.id))
		.where(eq(memberRole.roleId, id))
		.orderBy(asc(member.lastName), asc(member.firstName));
	return { ...row, permissionKeys: perms.map((p) => p.key), holders };
}

async function assertUniqueRoleName(db: Db, name: string, exceptId?: string) {
	const rows = await db
		.select({ id: role.id })
		.from(role)
		.where(sql`lower(${role.name}) = ${name.toLowerCase()}`);
	if (rows.some((r) => r.id !== exceptId))
		throw new DomainError('A role with that name already exists.');
}

async function assertKnownPermissions(db: Db, keys: string[]) {
	const known = new Set((await listPermissionCatalogue(db)).map((p) => p.key));
	if (keys.some((k) => !known.has(k)))
		throw new DomainError('One of the chosen permissions does not exist.');
}

export async function createRole(
	db: Db,
	actor: AccessActor,
	input: { name: string; description: string; requires2fa: boolean; permissionKeys: string[] }
) {
	const name = input.name.trim();
	const bad = validateName(name);
	if (bad) throw new DomainError(bad);
	await assertUniqueRoleName(db, name);
	await assertKnownPermissions(db, input.permissionKeys);
	if (!canManageRole(actor.permissions, input.permissionKeys))
		throw new DomainError('You can only give a role permissions that you hold yourself.');
	const keys = (await db.select({ key: role.key }).from(role)).map((k) => k.key);
	const key = uniqueKey(slugify(name), keys);
	return db.transaction(async (tx) => {
		const [row] = await tx
			.insert(role)
			.values({
				key,
				name,
				description: input.description.trim().slice(0, 300),
				requires2fa: input.requires2fa
			})
			.returning({ id: role.id });
		if (input.permissionKeys.length)
			await tx
				.insert(rolePermission)
				.values(input.permissionKeys.map((k) => ({ roleId: row.id, permissionKey: k })));
		await audit(
			actor,
			'role.created',
			'role',
			row.id,
			{ key, name, requires2fa: input.requires2fa, permissions: [...input.permissionKeys].sort() },
			tx
		);
		return row.id;
	});
}

export async function updateRole(
	db: Db,
	actor: AccessActor,
	id: string,
	input: { name: string; description: string; requires2fa: boolean }
) {
	const cur = await getRole(db, id);
	if (!cur) throw new DomainError('Role not found.');
	if (isLockedRole(cur.key))
		throw new DomainError('The System Administrator role is locked and cannot be edited.');
	const name = input.name.trim();
	const bad = validateName(name);
	if (bad) throw new DomainError(bad);
	await assertUniqueRoleName(db, name, id);
	if (isTwoFactorLocked(cur.key) && !input.requires2fa)
		throw new DomainError('Two-factor is always required for this administrator role.');
	await db.transaction(async (tx) => {
		await tx
			.update(role)
			.set({
				name,
				description: input.description.trim().slice(0, 300),
				requires2fa: input.requires2fa
			})
			.where(eq(role.id, id));
		await audit(
			actor,
			'role.updated',
			'role',
			id,
			{
				before: { name: cur.name, description: cur.description, requires2fa: cur.requires2fa },
				after: {
					name,
					description: input.description.trim().slice(0, 300),
					requires2fa: input.requires2fa
				},
				holders: cur.holders.length
			},
			tx
		);
	});
}

export async function setRolePermissions(db: Db, actor: AccessActor, id: string, wanted: string[]) {
	const cur = await getRole(db, id);
	if (!cur) throw new DomainError('Role not found.');
	if (isLockedRole(cur.key))
		throw new DomainError('The System Administrator role is locked and cannot be edited.');
	await assertKnownPermissions(db, wanted);
	const { added, removed } = diffKeys(cur.permissionKeys, wanted);
	if (added.length === 0 && removed.length === 0) return;
	if (!canManageRole(actor.permissions, added))
		throw new DomainError('You can only add permissions that you hold yourself.');
	await db.transaction(async (tx) => {
		for (const k of removed)
			await tx
				.delete(rolePermission)
				.where(and(eq(rolePermission.roleId, id), eq(rolePermission.permissionKey, k)));
		if (added.length)
			await tx.insert(rolePermission).values(added.map((k) => ({ roleId: id, permissionKey: k })));
		await audit(
			actor,
			'role.permissions_changed',
			'role',
			id,
			{ added, removed, holders: cur.holders.length },
			tx
		);
	});
}

export async function retireRole(db: Db, actor: AccessActor, id: string) {
	const cur = await getRole(db, id);
	if (!cur) throw new DomainError('Role not found.');
	if (cur.isSystem || isLockedRole(cur.key))
		throw new DomainError('This role is built in and cannot be retired.');
	if (cur.retiredAt) throw new DomainError('Already retired.');
	if (cur.holders.length > 0)
		throw new DomainError(
			`${cur.holders.length} member${cur.holders.length === 1 ? ' still holds' : 's still hold'} this role. Remove it from them first.`
		);
	await db.transaction(async (tx) => {
		await tx.update(role).set({ retiredAt: new Date() }).where(eq(role.id, id));
		await audit(actor, 'role.retired', 'role', id, { name: cur.name }, tx);
	});
}

export async function restoreRole(db: Db, actor: AccessActor, id: string) {
	const cur = await getRole(db, id);
	if (!cur) throw new DomainError('Role not found.');
	if (!cur.retiredAt) throw new DomainError('That role is not retired.');
	await db.transaction(async (tx) => {
		await tx.update(role).set({ retiredAt: null }).where(eq(role.id, id));
		await audit(actor, 'role.restored', 'role', id, { name: cur.name }, tx);
	});
}

// ============================================================ exceptions
export async function listExceptions(db: Db, memberId: string) {
	const rows = await db
		.select({
			sectionKey: memberSectionGrant.sectionKey,
			sectionName: section.name,
			reason: memberSectionGrant.reason,
			grantedAt: memberSectionGrant.grantedAt,
			grantedBy: memberSectionGrant.grantedBy
		})
		.from(memberSectionGrant)
		.innerJoin(section, eq(memberSectionGrant.sectionKey, section.key))
		.where(eq(memberSectionGrant.memberId, memberId))
		.orderBy(asc(section.sortOrder));
	const granters = await db
		.select({ id: member.id, firstName: member.firstName, lastName: member.lastName })
		.from(member);
	return rows.map((r) => {
		const g = granters.find((x) => x.id === r.grantedBy);
		return { ...r, grantedByName: g ? `${g.firstName} ${g.lastName}` : 'Unknown' };
	});
}

export async function grantException(
	db: Db,
	actor: AccessActor,
	memberId: string,
	sectionKey: string,
	reason: string
) {
	const bad = validateReason(reason);
	if (bad) throw new DomainError(bad);
	const [sec] = await db.select().from(section).where(eq(section.key, sectionKey)).limit(1);
	if (!sec) throw new DomainError('Choose a section.');
	if (!actor.sections.has(sectionKey))
		throw new DomainError('You can only grant a section that you can open yourself.');
	const [m] = await db
		.select({ id: member.id, classificationId: member.classificationId })
		.from(member)
		.where(eq(member.id, memberId))
		.limit(1);
	if (!m) throw new DomainError('Member not found.');
	const viaClass = await db
		.select({ k: classificationSection.sectionKey })
		.from(classificationSection)
		.where(eq(classificationSection.classificationId, m.classificationId));
	if (viaClass.some((c) => c.k === sectionKey))
		throw new DomainError(
			'That section is already open to this member through their classification.'
		);
	const existing = await listExceptions(db, memberId);
	if (existing.some((e) => e.sectionKey === sectionKey))
		throw new DomainError('This member already has an exception for that section.');
	await db.transaction(async (tx) => {
		await tx
			.insert(memberSectionGrant)
			.values({ memberId, sectionKey, reason: reason.trim(), grantedBy: actor.memberId });
		await audit(
			actor,
			'member.exception_granted',
			'member',
			memberId,
			{ section: sectionKey, reason: reason.trim() },
			tx
		);
	});
}

export async function removeException(
	db: Db,
	actor: AccessActor,
	memberId: string,
	sectionKey: string
) {
	await db.transaction(async (tx) => {
		const rows = await tx
			.delete(memberSectionGrant)
			.where(
				and(
					eq(memberSectionGrant.memberId, memberId),
					eq(memberSectionGrant.sectionKey, sectionKey)
				)
			)
			.returning({ id: memberSectionGrant.id });
		if (rows.length === 0) throw new DomainError('That exception no longer exists.');
		await audit(actor, 'member.exception_removed', 'member', memberId, { section: sectionKey }, tx);
	});
}

// ============================================================ effective access
export async function explainAccess(db: Db, memberId: string) {
	const [m] = await db
		.select({
			classificationId: member.classificationId,
			classificationKey: classification.key,
			classificationName: classification.name
		})
		.from(member)
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.where(eq(member.id, memberId))
		.limit(1);
	if (!m) return null;
	const [sections, viaClass, roles, rolePerms, exceptions] = await Promise.all([
		listSections(db),
		db
			.select({ k: classificationSection.sectionKey })
			.from(classificationSection)
			.where(eq(classificationSection.classificationId, m.classificationId)),
		db
			.select({ id: role.id, key: role.key, name: role.name })
			.from(memberRole)
			.innerJoin(role, eq(memberRole.roleId, role.id))
			.where(eq(memberRole.memberId, memberId)),
		db
			.select({ roleId: rolePermission.roleId, key: rolePermission.permissionKey })
			.from(rolePermission),
		listExceptions(db, memberId)
	]);
	const roleIds = new Set(roles.map((r) => r.id));
	const permissionKeys = [
		...new Set(rolePerms.filter((p) => roleIds.has(p.roleId)).map((p) => p.key))
	].sort();
	const open = openSections(
		viaClass.map((c) => c.k),
		exceptions.map((e) => e.sectionKey)
	);
	return {
		classification: { key: m.classificationKey, name: m.classificationName },
		roles: roles.map((r) => ({ key: r.key, name: r.name })),
		permissionKeys,
		sections: sections.map((s) => ({
			key: s.key,
			name: s.name,
			open: open.has(s.key),
			via: viaClass.some((c) => c.k === s.key)
				? ('classification' as const)
				: exceptions.some((e) => e.sectionKey === s.key)
					? ('exception' as const)
					: null
		})),
		exceptions
	};
}

// ============================================================ audit log reader
export const AUDIT_PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AuditFilter = {
	action?: string;
	actor?: string;
	target?: string;
	from?: string;
	to?: string;
	page?: number;
};

export async function listAudit(db: Db, f: AuditFilter) {
	const conds = [];
	if (f.action?.trim())
		conds.push(ilike(auditLog.action, `%${f.action.trim().replace(/[%_]/g, '')}%`));
	if (f.actor?.trim()) {
		if (!UUID.test(f.actor.trim())) return { rows: [], total: 0, page: 1, pages: 1 };
		conds.push(eq(auditLog.actorMemberId, f.actor.trim()));
	}
	if (f.target?.trim()) conds.push(eq(auditLog.targetId, f.target.trim()));
	if (f.from && !Number.isNaN(Date.parse(f.from))) conds.push(gte(auditLog.at, new Date(f.from)));
	if (f.to && !Number.isNaN(Date.parse(f.to)))
		conds.push(lte(auditLog.at, new Date(new Date(f.to).getTime() + 24 * 3600 * 1000 - 1)));
	const where = conds.length ? and(...conds) : undefined;
	const [t] = await db.select({ n: count() }).from(auditLog).where(where);
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
	const page = Math.min(Math.max(1, Math.floor(f.page ?? 1)), pages);
	const rows = await db
		.select({
			id: auditLog.id,
			at: auditLog.at,
			action: auditLog.action,
			targetType: auditLog.targetType,
			targetId: auditLog.targetId,
			detail: auditLog.detail,
			ip: auditLog.ipAddress,
			actorId: auditLog.actorMemberId,
			actorFirst: member.firstName,
			actorLast: member.lastName
		})
		.from(auditLog)
		.leftJoin(member, eq(auditLog.actorMemberId, member.id))
		.where(where)
		.orderBy(desc(auditLog.at), desc(auditLog.id))
		.limit(AUDIT_PAGE_SIZE)
		.offset((page - 1) * AUDIT_PAGE_SIZE);
	return { rows, total, page, pages };
}
