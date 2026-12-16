// THE ONLY way member-facing pages read the forum (Phase 8, REQ-FORUM-005, 006, 016, SEC-013). Category list, topic lists, threads,
// search and the dashboard panel all come through here.
//
// The first step is always to work out which categories THIS member may see (categoryAccess), from the database, on every
// request, so a changed classification or role takes effect on the next page load (REQ-SEC-012). Every other query is then
// limited to those categories, and a lookup of anything outside them answers "not found", exactly like something that does
// not exist. Nothing outside this file may query the forum tables for a member (a structural test checks it).
import { asc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import {
	forumCategory,
	forumCategoryClassification,
	forumCategoryRole,
	member,
	memberRole
} from '../db/identity-schema.js';
import { categoryAccess, type CategoryAccess, type CategoryRules } from './access.js';
import { isUuid } from './rules.js';

export type ForumViewer = { memberId: string };

export type VisibleCategory = {
	id: string;
	name: string;
	description: string | null;
	sortOrder: number;
} & CategoryAccess;

/** The categories this member may see, in display order, each with what they may do there. Retired categories never appear. */
export async function visibleCategories(db: Db, viewer: ForumViewer): Promise<VisibleCategory[]> {
	const [[m], roles, cats, classRows, roleRows] = await Promise.all([
		db
			.select({ classificationId: member.classificationId })
			.from(member)
			.where(eq(member.id, viewer.memberId))
			.limit(1),
		db
			.select({ roleId: memberRole.roleId })
			.from(memberRole)
			.where(eq(memberRole.memberId, viewer.memberId)),
		db
			.select()
			.from(forumCategory)
			.where(isNull(forumCategory.retiredAt))
			.orderBy(asc(forumCategory.sortOrder), asc(forumCategory.name)),
		db.select().from(forumCategoryClassification),
		db.select().from(forumCategoryRole)
	]);
	if (!m) return [];
	const facts = {
		classificationId: m.classificationId,
		roleIds: new Set(roles.map((r) => r.roleId))
	};
	const out: VisibleCategory[] = [];
	for (const c of cats) {
		const rules: CategoryRules = {
			viewAll: c.viewAll,
			viewClassificationIds: classRows
				.filter((r) => r.categoryId === c.id)
				.map((r) => r.classificationId),
			viewRoleIds: roleRows
				.filter((r) => r.categoryId === c.id && r.kind === 'view')
				.map((r) => r.roleId),
			startRoleIds: roleRows
				.filter((r) => r.categoryId === c.id && r.kind === 'start')
				.map((r) => r.roleId),
			moderateRoleIds: roleRows
				.filter((r) => r.categoryId === c.id && r.kind === 'moderate')
				.map((r) => r.roleId)
		};
		const a = categoryAccess(facts, rules);
		if (a.canView)
			out.push({
				id: c.id,
				name: c.name,
				description: c.description,
				sortOrder: c.sortOrder,
				...a
			});
	}
	return out;
}

/** One category the member may see, or null. A category they may not see looks exactly like one that does not exist. */
export async function getVisibleCategory(
	db: Db,
	viewer: ForumViewer,
	id: string
): Promise<VisibleCategory | null> {
	if (!isUuid(id)) return null;
	return (await visibleCategories(db, viewer)).find((c) => c.id === id) ?? null;
}
