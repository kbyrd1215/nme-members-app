// Member administration. Every function here assumes the caller already checked the permission
// (the guard() wrapper in the route does that) and enforces the business rules itself.
import { randomBytes } from 'node:crypto';
import { and, asc, eq, ilike, isNull, ne, or } from 'drizzle-orm';
import { getConfig } from '../config.js';
import type { Db } from '../db/client.js';
import {
	session as sessionTable,
	twoFactor as twoFactorTable,
	user as userTable
} from '../db/auth-schema.js';
import {
	accountInvitation,
	classification,
	member,
	memberProfile,
	memberRole,
	role,
	rolePermission,
	type MemberStatus
} from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { getAuth } from '../auth/auth.js';
import { normaliseEmail } from '../auth/lockout.js';
import { validatePassword } from '../auth/password-policy.js';
import { sendEmail, sendEmailQuietly } from '../email/send.js';
import { invitationEmail, securityNoticeEmail } from '../email/templates.js';
import { canManageRole, diffRoles, type PermissionSet } from '../authz/rules.js';
import { validateJoinDate } from '../profiles/validation.js';
import { DomainError } from './errors.js';
import { hashToken, INVITATION_LIFETIME_MS, isUsable, newToken } from './tokens.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Actor = { memberId: string; ip: string | null };

const SYSADMIN = 'system_administrator';

// ---------- reading ----------

export async function listMembers(db: Db, filter: { status?: string; q?: string }) {
	const conditions = [];
	if (filter.status && ['invited', 'active', 'deactivated'].includes(filter.status)) {
		conditions.push(eq(member.status, filter.status as MemberStatus));
	}
	if (filter.q?.trim()) {
		const like = `%${filter.q.trim().replace(/[%_]/g, '')}%`;
		conditions.push(
			or(ilike(member.firstName, like), ilike(member.lastName, like), ilike(userTable.email, like))
		);
	}
	const rows = await db
		.select({
			id: member.id,
			firstName: member.firstName,
			lastName: member.lastName,
			status: member.status,
			anonymizedAt: member.anonymizedAt,
			email: userTable.email,
			classification: classification.name
		})
		.from(member)
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.where(conditions.length ? and(...conditions) : undefined)
		.orderBy(asc(member.lastName), asc(member.firstName));

	const roles = await db
		.select({ memberId: memberRole.memberId, name: role.name })
		.from(memberRole)
		.innerJoin(role, eq(memberRole.roleId, role.id));
	return rows.map((r) => ({
		...r,
		roles: roles.filter((x) => x.memberId === r.id).map((x) => x.name)
	}));
}

export async function getMember(db: Db, id: string) {
	const [m] = await db
		.select({
			id: member.id,
			userId: member.userId,
			firstName: member.firstName,
			lastName: member.lastName,
			status: member.status,
			createdAt: member.createdAt,
			activatedAt: member.activatedAt,
			deactivatedAt: member.deactivatedAt,
			anonymizedAt: member.anonymizedAt,
			joinedOn: member.joinedOn,
			email: userTable.email,
			twoFactorEnabled: userTable.twoFactorEnabled,
			classificationKey: classification.key,
			classificationName: classification.name
		})
		.from(member)
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.where(eq(member.id, id))
		.limit(1);
	if (!m) return null;
	const roleRows = await db
		.select({ key: role.key })
		.from(memberRole)
		.innerJoin(role, eq(memberRole.roleId, role.id))
		.where(eq(memberRole.memberId, id));
	return { ...m, roleKeys: roleRows.map((r) => r.key) };
}

export async function listClassifications(db: Db) {
	return db
		.select()
		.from(classification)
		.where(isNull(classification.retiredAt))
		.orderBy(asc(classification.sortOrder));
}

/** Roles with the permissions each carries, so the screen can show which ones the signed-in admin may grant. */
export async function listRolesWithPermissions(db: Db) {
	const roles = await db.select().from(role).where(isNull(role.retiredAt)).orderBy(asc(role.name));
	const perms = await db.select().from(rolePermission);
	return roles.map((r) => ({
		...r,
		permissionKeys: perms.filter((p) => p.roleId === r.id).map((p) => p.permissionKey)
	}));
}

async function activeSystemAdminCount(db: Db | Tx, excludingMemberId?: string): Promise<number> {
	const rows = await db
		.select({ id: member.id })
		.from(member)
		.innerJoin(memberRole, eq(memberRole.memberId, member.id))
		.innerJoin(role, eq(memberRole.roleId, role.id))
		.where(
			and(
				eq(role.key, SYSADMIN),
				eq(member.status, 'active'),
				excludingMemberId ? ne(member.id, excludingMemberId) : undefined
			)
		);
	return rows.length;
}

/** The single place that decides "has history". Later phases add checks for posts, results, photos and uploads. */
export function memberHasHistory(_db: Db | Tx, m: { activatedAt: Date | null }): Promise<boolean> {
	return Promise.resolve(m.activatedAt !== null);
}

// ---------- invitations ----------

/** Revokes earlier unused links and creates a new one. Returns the raw token, shown only in the email. */
export async function issueInvitation(
	tx: Tx | Db,
	memberId: string,
	createdBy: string | null
): Promise<string> {
	await tx
		.delete(accountInvitation)
		.where(and(eq(accountInvitation.memberId, memberId), isNull(accountInvitation.usedAt)));
	const token = newToken();
	await tx.insert(accountInvitation).values({
		memberId,
		tokenHash: hashToken(token),
		expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
		createdBy
	});
	return token;
}

export const welcomeUrl = (token: string) =>
	`${getConfig().APP_ORIGIN}/welcome/${encodeURIComponent(token)}`;

/** For the welcome page: is this link usable, and for whom? */
export async function lookupInvitation(db: Db, token: string) {
	const [row] = await db
		.select({
			id: accountInvitation.id,
			memberId: accountInvitation.memberId,
			usedAt: accountInvitation.usedAt,
			expiresAt: accountInvitation.expiresAt,
			status: member.status,
			firstName: member.firstName,
			userId: member.userId,
			email: userTable.email
		})
		.from(accountInvitation)
		.innerJoin(member, eq(accountInvitation.memberId, member.id))
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.where(eq(accountInvitation.tokenHash, hashToken(token)))
		.limit(1);
	if (!row || !isUsable(row) || row.status !== 'invited') return null;
	return row;
}

/** Sets the first password from an invitation link. The link works once. */
export async function acceptInvitation(
	db: Db,
	token: string,
	password: string,
	ip: string | null
): Promise<void> {
	const inv = await lookupInvitation(db, token);
	if (!inv)
		throw new DomainError('This link is not valid any more. Ask a board member to send a new one.');
	const problems = validatePassword(password, { email: inv.email });
	if (problems.length) throw new DomainError(problems.join(' '));

	// Claim the link atomically, so two clicks cannot both succeed.
	const claimed = await db
		.update(accountInvitation)
		.set({ usedAt: new Date() })
		.where(and(eq(accountInvitation.id, inv.id), isNull(accountInvitation.usedAt)))
		.returning({ id: accountInvitation.id });
	if (claimed.length === 0)
		throw new DomainError('This link is not valid any more. Ask a board member to send a new one.');

	try {
		// Spike SP-1: the admin API needs a session here, so use the library's own hasher and adapter.
		const ctx = await getAuth().$context;
		const hash = await ctx.password.hash(password);
		await ctx.internalAdapter.updatePassword(inv.userId, hash);
		await db.transaction(async (tx) => {
			await tx
				.update(member)
				.set({ status: 'active', activatedAt: new Date() })
				.where(eq(member.id, inv.memberId));
			await writeAudit(
				{
					actorMemberId: inv.memberId,
					action: 'member.activated',
					targetType: 'member',
					targetId: inv.memberId,
					ipAddress: ip
				},
				tx
			);
		});
	} catch (e) {
		await db
			.update(accountInvitation)
			.set({ usedAt: null })
			.where(eq(accountInvitation.id, inv.id)); // let them retry
		throw e;
	}
	await sendEmailQuietly(inv.email, securityNoticeEmail('activated'));
}

// ---------- create ----------

export type CreateInput = {
	email: string;
	firstName: string;
	lastName: string;
	classificationKey: string;
	roleKeys: string[];
	joinedOn: string;
};

export async function createMember(
	db: Db,
	actor: Actor,
	actorPerms: PermissionSet,
	input: CreateInput
) {
	const email = normaliseEmail(input.email);
	const joined = validateJoinDate(input.joinedOn);
	if (!joined.ok) throw new DomainError(joined.error);
	const [existing] = await db
		.select({ id: userTable.id })
		.from(userTable)
		.where(eq(userTable.email, email))
		.limit(1);
	if (existing) throw new DomainError('A member with that email address already exists.');

	const [cls] = await db
		.select()
		.from(classification)
		.where(and(eq(classification.key, input.classificationKey), isNull(classification.retiredAt)))
		.limit(1);
	if (!cls) throw new DomainError('Choose a classification.');

	const allRoles = await listRolesWithPermissions(db);
	const wanted = allRoles.filter((r) => input.roleKeys.includes(r.key));
	if (wanted.length !== new Set(input.roleKeys).size)
		throw new DomainError('One of the chosen roles does not exist.');
	if (wanted.length > 0 && !actorPerms.has('member.assign_role'))
		throw new DomainError('You may not assign roles.');
	for (const r of wanted) {
		if (!canManageRole(actorPerms, r.permissionKeys))
			throw new DomainError(
				`You cannot grant the ${r.name} role because it carries permissions you do not hold.`
			);
	}

	// The account is created with a random password nobody knows; the member sets a real one from the emailed link.
	const created = await getAuth().api.createUser({
		body: {
			email,
			password: randomBytes(32).toString('base64url'),
			name: `${input.firstName} ${input.lastName}`.trim(),
			role: 'user'
		}
	});
	const userId = created.user.id;

	let token: string;
	let memberId: string;
	try {
		({ token, memberId } = await db.transaction(async (tx) => {
			const [m] = await tx
				.insert(member)
				.values({
					userId,
					firstName: input.firstName,
					lastName: input.lastName,
					classificationId: cls.id,
					status: 'invited',
					createdBy: actor.memberId,
					joinedOn: joined.value
				})
				.returning({ id: member.id });
			if (wanted.length)
				await tx
					.insert(memberRole)
					.values(wanted.map((r) => ({ memberId: m.id, roleId: r.id, grantedBy: actor.memberId })));
			const t = await issueInvitation(tx, m.id, actor.memberId);
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'member.created',
					targetType: 'member',
					targetId: m.id,
					detail: {
						email,
						classification: cls.key,
						roles: wanted.map((r) => r.key),
						joinedOn: joined.value
					},
					ipAddress: actor.ip
				},
				tx
			);
			return { token: t, memberId: m.id };
		}));
	} catch (e) {
		await db.delete(userTable).where(eq(userTable.id, userId)); // do not leave an orphan login behind
		throw e;
	}

	let emailSent = true;
	try {
		await sendEmail(email, invitationEmail(input.firstName, welcomeUrl(token)));
	} catch (e) {
		console.error('invitation email failed:', (e as Error).message);
		emailSent = false; // the member exists; the admin can press "Resend invitation"
	}
	return { memberId, emailSent };
}

export async function resendInvitation(db: Db, actor: Actor, memberId: string): Promise<boolean> {
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (m.status !== 'invited')
		throw new DomainError(
			'Only members who have not set a password yet can be sent a new invitation.'
		);
	const token = await db.transaction(async (tx) => {
		const t = await issueInvitation(tx, memberId, actor.memberId);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.invitation_resent',
				targetType: 'member',
				targetId: memberId,
				ipAddress: actor.ip
			},
			tx
		);
		return t;
	});
	return sendEmailQuietly(m.email, invitationEmail(m.firstName, welcomeUrl(token)));
}

// ---------- edit ----------

export async function updateName(
	db: Db,
	actor: Actor,
	memberId: string,
	firstName: string,
	lastName: string
) {
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	await db.transaction(async (tx) => {
		await tx.update(member).set({ firstName, lastName }).where(eq(member.id, memberId));
		await tx
			.update(userTable)
			.set({ name: `${firstName} ${lastName}`.trim() })
			.where(eq(userTable.id, m.userId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.updated',
				targetType: 'member',
				targetId: memberId,
				detail: { changed: ['name'] },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setJoinedOn(db: Db, actor: Actor, memberId: string, value: string) {
	const v = validateJoinDate(value);
	if (!v.ok) throw new DomainError(v.error);
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (m.joinedOn === v.value) return;
	await db.transaction(async (tx) => {
		await tx.update(member).set({ joinedOn: v.value }).where(eq(member.id, memberId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.join_date_changed',
				targetType: 'member',
				targetId: memberId,
				detail: { from: m.joinedOn, to: v.value },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setClassification(
	db: Db,
	actor: Actor,
	memberId: string,
	classificationKey: string
) {
	const [cls] = await db
		.select()
		.from(classification)
		.where(and(eq(classification.key, classificationKey), isNull(classification.retiredAt)))
		.limit(1);
	if (!cls) throw new DomainError('Choose a classification.');
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (m.classificationKey === cls.key) return;
	await db.transaction(async (tx) => {
		await tx.update(member).set({ classificationId: cls.id }).where(eq(member.id, memberId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.classification_changed',
				targetType: 'member',
				targetId: memberId,
				detail: { from: m.classificationKey, to: cls.key },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setRoles(
	db: Db,
	actor: Actor,
	actorPerms: PermissionSet,
	memberId: string,
	wantedKeys: string[]
) {
	if (memberId === actor.memberId)
		throw new DomainError('You cannot change your own roles. Ask another administrator.');
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	const all = await listRolesWithPermissions(db);
	const known = new Set(all.map((r) => r.key));
	if (wantedKeys.some((k) => !known.has(k)))
		throw new DomainError('One of the chosen roles does not exist.');

	const { added, removed } = diffRoles(m.roleKeys, wantedKeys);
	if (added.length === 0 && removed.length === 0) return;
	for (const key of [...added, ...removed]) {
		const r = all.find((x) => x.key === key)!;
		if (!canManageRole(actorPerms, r.permissionKeys))
			throw new DomainError(
				`You cannot change the ${r.name} role because it carries permissions you do not hold.`
			);
	}
	if (
		removed.includes(SYSADMIN) &&
		m.status === 'active' &&
		(await activeSystemAdminCount(db, memberId)) < 1
	) {
		throw new DomainError('That would leave the application with no System Administrator.');
	}

	await db.transaction(async (tx) => {
		for (const key of removed) {
			const r = all.find((x) => x.key === key)!;
			await tx
				.delete(memberRole)
				.where(and(eq(memberRole.memberId, memberId), eq(memberRole.roleId, r.id)));
		}
		for (const key of added) {
			const r = all.find((x) => x.key === key)!;
			await tx.insert(memberRole).values({ memberId, roleId: r.id, grantedBy: actor.memberId });
		}
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.roles_changed',
				targetType: 'member',
				targetId: memberId,
				detail: { added, removed },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

// ---------- status changes ----------

async function revokeAllSessions(tx: Tx, userId: string) {
	await tx.delete(sessionTable).where(eq(sessionTable.userId, userId));
}

export async function deactivate(db: Db, actor: Actor, memberId: string) {
	if (memberId === actor.memberId) throw new DomainError('You cannot deactivate your own account.');
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (m.status === 'deactivated') throw new DomainError('That member is already deactivated.');
	if (
		m.roleKeys.includes(SYSADMIN) &&
		m.status === 'active' &&
		(await activeSystemAdminCount(db, memberId)) < 1
	) {
		throw new DomainError('That would leave the application with no System Administrator.');
	}
	await db.transaction(async (tx) => {
		// Spike SP-1: banUser needs an admin session, so we do the same two things in one transaction.
		await tx
			.update(userTable)
			.set({ banned: true, banReason: 'deactivated' })
			.where(eq(userTable.id, m.userId));
		await revokeAllSessions(tx, m.userId);
		await tx
			.update(member)
			.set({ status: 'deactivated', deactivatedAt: new Date() })
			.where(eq(member.id, memberId));
		// Deactivation withdraws permission to contact the member (REQ-PROFILE-012). Reactivating does not turn them back on.
		const now = new Date();
		const cleared = await tx
			.update(memberProfile)
			.set({
				optInEmail: false,
				optInPhone: false,
				optInMail: false,
				optInEmailAt: now,
				optInPhoneAt: now,
				optInMailAt: now,
				updatedAt: now
			})
			.where(
				and(
					eq(memberProfile.memberId, memberId),
					or(
						eq(memberProfile.optInEmail, true),
						eq(memberProfile.optInPhone, true),
						eq(memberProfile.optInMail, true)
					)
				)
			)
			.returning({ id: memberProfile.memberId });
		if (cleared.length) {
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'member.contact_opt_ins_cleared',
					targetType: 'member',
					targetId: memberId,
					detail: { reason: 'deactivated' },
					ipAddress: actor.ip
				},
				tx
			);
		}
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.deactivated',
				targetType: 'member',
				targetId: memberId,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function reactivate(db: Db, actor: Actor, memberId: string) {
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (m.status !== 'deactivated')
		throw new DomainError('Only deactivated members can be reactivated.');
	const neverActivated = m.activatedAt === null;
	const token = await db.transaction(async (tx) => {
		await tx
			.update(userTable)
			.set({ banned: false, banReason: null, banExpires: null })
			.where(eq(userTable.id, m.userId));
		await tx
			.update(member)
			.set({ status: neverActivated ? 'invited' : 'active', deactivatedAt: null })
			.where(eq(member.id, memberId));
		const t = neverActivated ? await issueInvitation(tx, memberId, actor.memberId) : null;
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.reactivated',
				targetType: 'member',
				targetId: memberId,
				ipAddress: actor.ip
			},
			tx
		);
		return t;
	});
	if (token) return sendEmailQuietly(m.email, invitationEmail(m.firstName, welcomeUrl(token)));
	// A password reset link lets the member sign in again (1 hour). The reset callback sends the email.
	await getAuth().api.requestPasswordReset({ body: { email: m.email, redirectTo: '/login' } });
	return true;
}

export async function reset2fa(db: Db, actor: Actor, memberId: string) {
	if (memberId === actor.memberId)
		throw new DomainError(
			'You cannot reset your own two-factor setup. Ask another System Administrator.'
		);
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (!m.twoFactorEnabled) throw new DomainError('That member has not set up two-factor sign-in.');
	await db.transaction(async (tx) => {
		// No documented admin API exists for this (spike SP-2), so it is our own transaction.
		await tx.delete(twoFactorTable).where(eq(twoFactorTable.userId, m.userId));
		await tx.update(userTable).set({ twoFactorEnabled: false }).where(eq(userTable.id, m.userId));
		await revokeAllSessions(tx, m.userId);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.2fa_reset',
				targetType: 'member',
				targetId: memberId,
				ipAddress: actor.ip
			},
			tx
		);
	});
	await sendEmailQuietly(m.email, securityNoticeEmail('two_factor_reset'));
}

export async function setAnonymized(db: Db, actor: Actor, memberId: string, on: boolean) {
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (on === (m.anonymizedAt !== null)) return;
	await db.transaction(async (tx) => {
		await tx
			.update(member)
			.set(
				on
					? { anonymizedAt: new Date(), anonymizedBy: actor.memberId }
					: { anonymizedAt: null, anonymizedBy: null }
			)
			.where(eq(member.id, memberId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: on ? 'member.anonymized' : 'member.anonymity_removed',
				targetType: 'member',
				targetId: memberId,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function deleteMember(db: Db, actor: Actor, memberId: string) {
	if (memberId === actor.memberId) throw new DomainError('You cannot delete your own account.');
	const m = await getMember(db, memberId);
	if (!m) throw new DomainError('Member not found.');
	if (await memberHasHistory(db, m)) {
		throw new DomainError(
			'This member has history in the application, so deleting would erase it. Deactivate them instead, or show them as an anonymous member.'
		);
	}
	await db.transaction(async (tx) => {
		await tx.delete(member).where(eq(member.id, memberId)); // invitations and roles go with it
		await tx.delete(userTable).where(eq(userTable.id, m.userId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'member.deleted',
				targetType: 'member',
				targetId: memberId,
				detail: { email: m.email },
				ipAddress: actor.ip
			},
			tx
		);
	});
}
