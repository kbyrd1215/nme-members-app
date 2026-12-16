// Forum categories: the write side and the administration reads (Phase 8a). Members read through visible.ts only.
// Callers have already checked forum.manage_categories.
import { and, asc, count, eq, isNull, ne, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import {
	classification,
	forumCategory,
	forumCategoryClassification,
	forumCategoryRole,
	forumTopic,
	role,
	type ForumRoleKind
} from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { viewSummary, type ValidCategory } from './rules.js';

export type ForumActor = { memberId: string; ip: string | null };

export async function listClassificationChoices(db: Db) {
	return db
		.select({ id: classification.id, name: classification.name })
		.from(classification)
		.where(isNull(classification.retiredAt))
		.orderBy(asc(classification.sortOrder), asc(classification.name));
}

export async function listRoleChoices(db: Db) {
	return db
		.select({ id: role.id, name: role.name })
		.from(role)
		.where(isNull(role.retiredAt))
		.orderBy(asc(role.name));
}

/** Discussions in each category (removed ones are not counted). */
async function topicCounts(db: Pick<Db, 'select'>): Promise<Map<string, number>> {
	const rows = await db
		.select({ categoryId: forumTopic.categoryId, n: count() })
		.from(forumTopic)
		.where(isNull(forumTopic.removedAt))
		.groupBy(forumTopic.categoryId);
	return new Map(rows.map((r) => [r.categoryId, r.n]));
}

async function accessRows(db: Pick<Db, 'select'>) {
	const [classRows, roleRows] = await Promise.all([
		db.select().from(forumCategoryClassification),
		db.select().from(forumCategoryRole)
	]);
	return { classRows, roleRows };
}

const roleIds = (
	rows: { categoryId: string; roleId: string; kind: ForumRoleKind }[],
	id: string,
	kind: ForumRoleKind
) => rows.filter((r) => r.categoryId === id && r.kind === kind).map((r) => r.roleId);

export async function listCategoriesAdmin(db: Db) {
	const [cats, { classRows, roleRows }, classes, roles, counts] = await Promise.all([
		db.select().from(forumCategory).orderBy(asc(forumCategory.sortOrder), asc(forumCategory.name)),
		accessRows(db),
		db.select({ id: classification.id, name: classification.name }).from(classification),
		db.select({ id: role.id, name: role.name }).from(role),
		topicCounts(db)
	]);
	const className = new Map(classes.map((c) => [c.id, c.name]));
	const roleName = new Map(roles.map((r) => [r.id, r.name]));
	return cats.map((c) => ({
		id: c.id,
		name: c.name,
		sortOrder: c.sortOrder,
		retired: c.retiredAt !== null,
		topics: counts.get(c.id) ?? 0,
		viewText: viewSummary({
			viewAll: c.viewAll,
			classificationNames: classRows
				.filter((r) => r.categoryId === c.id)
				.map((r) => className.get(r.classificationId) ?? 'Unknown'),
			roleNames: roleIds(roleRows, c.id, 'view').map((r) => roleName.get(r) ?? 'Unknown')
		})
	}));
}

export async function getCategoryAdmin(db: Db, id: string) {
	const [c] = await db.select().from(forumCategory).where(eq(forumCategory.id, id)).limit(1);
	if (!c) return null;
	const [{ classRows, roleRows }, counts] = await Promise.all([accessRows(db), topicCounts(db)]);
	return {
		id: c.id,
		name: c.name,
		description: c.description ?? '',
		sortOrder: c.sortOrder,
		viewAll: c.viewAll,
		retired: c.retiredAt !== null,
		viewClassificationIds: classRows
			.filter((r) => r.categoryId === id)
			.map((r) => r.classificationId),
		viewRoleIds: roleIds(roleRows, id, 'view'),
		startRoleIds: roleIds(roleRows, id, 'start'),
		moderateRoleIds: roleIds(roleRows, id, 'moderate'),
		topics: counts.get(id) ?? 0
	};
}

async function assertUniqueName(db: Pick<Db, 'select'>, name: string, exceptId: string | null) {
	const same = await db
		.select({ id: forumCategory.id })
		.from(forumCategory)
		.where(
			and(
				sql`lower(${forumCategory.name}) = lower(${name})`,
				isNull(forumCategory.retiredAt),
				exceptId ? ne(forumCategory.id, exceptId) : undefined
			)
		)
		.limit(1);
	if (same.length) throw new DomainError('Another active category already has that name.');
}

async function writeAccess(
	tx: Pick<Db, 'insert' | 'delete'>,
	categoryId: string,
	v: ValidCategory
) {
	await tx
		.delete(forumCategoryClassification)
		.where(eq(forumCategoryClassification.categoryId, categoryId));
	await tx.delete(forumCategoryRole).where(eq(forumCategoryRole.categoryId, categoryId));
	if (v.viewClassificationIds.length)
		await tx
			.insert(forumCategoryClassification)
			.values(
				v.viewClassificationIds.map((classificationId) => ({ categoryId, classificationId }))
			);
	const rows = [
		...v.viewRoleIds.map((roleId) => ({ categoryId, roleId, kind: 'view' as const })),
		...v.startRoleIds.map((roleId) => ({ categoryId, roleId, kind: 'start' as const })),
		...v.moderateRoleIds.map((roleId) => ({ categoryId, roleId, kind: 'moderate' as const }))
	];
	if (rows.length) await tx.insert(forumCategoryRole).values(rows);
}

/** Every listed id must exist (and be active), so a hand-built request cannot attach something unknown. */
async function assertKnown(tx: Pick<Db, 'select'>, v: ValidCategory) {
	const [classes, roles] = await Promise.all([
		tx
			.select({ id: classification.id })
			.from(classification)
			.where(isNull(classification.retiredAt)),
		tx.select({ id: role.id }).from(role).where(isNull(role.retiredAt))
	]);
	const c = new Set(classes.map((x) => x.id));
	const r = new Set(roles.map((x) => x.id));
	if (
		v.viewClassificationIds.some((x) => !c.has(x)) ||
		[...v.viewRoleIds, ...v.startRoleIds, ...v.moderateRoleIds].some((x) => !r.has(x))
	)
		throw new DomainError('Choose classifications and roles from the lists.');
}

export async function createCategory(db: Db, actor: ForumActor, v: ValidCategory) {
	return db.transaction(async (tx) => {
		await assertUniqueName(tx, v.name, null);
		await assertKnown(tx, v);
		const [c] = await tx
			.insert(forumCategory)
			.values({
				key: `custom_${crypto.randomUUID().slice(0, 8)}`,
				name: v.name,
				description: v.description,
				viewAll: v.viewAll,
				sortOrder: v.sortOrder
			})
			.returning({ id: forumCategory.id });
		await writeAccess(tx, c.id, v);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'forum.category_created',
				targetType: 'forum_category',
				targetId: c.id,
				ipAddress: actor.ip
			},
			tx
		);
		return c.id;
	});
}

const same = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && [...a].sort().join() === [...b].sort().join();

export async function editCategory(db: Db, actor: ForumActor, id: string, v: ValidCategory) {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(forumCategory).where(eq(forumCategory.id, id)).limit(1);
		if (!cur) throw new DomainError('That category was not found.');
		if (cur.retiredAt === null) await assertUniqueName(tx, v.name, id);
		await assertKnown(tx, v);
		const { classRows, roleRows } = await accessRows(tx);
		const fields: string[] = [];
		if (cur.name !== v.name) fields.push('name');
		if ((cur.description ?? null) !== v.description) fields.push('description');
		if (cur.sortOrder !== v.sortOrder) fields.push('order');
		if (
			cur.viewAll !== v.viewAll ||
			!same(
				classRows.filter((r) => r.categoryId === id).map((r) => r.classificationId),
				v.viewClassificationIds
			) ||
			!same(roleIds(roleRows, id, 'view'), v.viewRoleIds)
		)
			fields.push('who may view');
		if (!same(roleIds(roleRows, id, 'start'), v.startRoleIds))
			fields.push('who may start discussions');
		if (!same(roleIds(roleRows, id, 'moderate'), v.moderateRoleIds)) fields.push('moderators');
		if (fields.length === 0) return;
		await tx
			.update(forumCategory)
			.set({ name: v.name, description: v.description, viewAll: v.viewAll, sortOrder: v.sortOrder })
			.where(eq(forumCategory.id, id));
		await writeAccess(tx, id, v);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'forum.category_edited',
				targetType: 'forum_category',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setCategoryRetired(db: Db, actor: ForumActor, id: string, retired: boolean) {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(forumCategory).where(eq(forumCategory.id, id)).limit(1);
		if (!cur) throw new DomainError('That category was not found.');
		if (!retired) await assertUniqueName(tx, cur.name, id);
		await tx
			.update(forumCategory)
			.set({ retiredAt: retired ? new Date() : null })
			.where(eq(forumCategory.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: retired ? 'forum.category_retired' : 'forum.category_restored',
				targetType: 'forum_category',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}
