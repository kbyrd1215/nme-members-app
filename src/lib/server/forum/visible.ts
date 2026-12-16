// THE ONLY way member-facing pages read the forum (Phase 8, REQ-FORUM-005, 006, 016, SEC-013). Category list, topic lists, threads,
// search and the dashboard panel all come through here.
//
// The first step is always to work out which categories THIS member may see (categoryAccess), from the database, on every
// request, so a changed classification or role takes effect on the next page load (REQ-SEC-012). Every other query is then
// limited to those categories, and a lookup of anything outside them answers "not found", exactly like something that does
// not exist. Nothing outside this file may query the forum tables for a member (a structural test checks it).
import { and, asc, count, desc, eq, inArray, isNull, max } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Db } from '../db/client.js';
import {
	forumCategory,
	forumCategoryClassification,
	forumCategoryRole,
	forumPost,
	forumTopic,
	member,
	memberRole
} from '../db/identity-schema.js';
import { displayName } from '../members/display.js';
import { categoryAccess, type CategoryAccess, type CategoryRules } from './access.js';
import { isUuid, ownPostRights, POSTS_PAGE_SIZE, TOPICS_PAGE_SIZE } from './rules.js';

export type ForumViewer = { memberId: string; isAdmin: boolean };

/** Builds the viewer from the signed-in member. The permission set comes from the database on every request. */
export function forumViewer(a: {
	memberId: string;
	permissions: ReadonlySet<string>;
}): ForumViewer {
	return { memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') };
}

const who = (v: ForumViewer) => ({ memberId: v.memberId, isAdmin: v.isAdmin });

/** Dates and times are shown in club (Central) time. */
export const when = (d: Date): string =>
	new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/Chicago',
		dateStyle: 'medium',
		timeStyle: 'short'
	}).format(d) + ' CT';

export type VisibleCategory = {
	id: string;
	name: string;
	description: string | null;
	sortOrder: number;
	topics: number;
	lastActivity: string | null;
} & CategoryAccess;

/** The categories this member may see, in display order, each with what they may do there. Retired categories never appear. */
export async function visibleCategories(db: Db, viewer: ForumViewer): Promise<VisibleCategory[]> {
	const [[m], roles, cats, classRows, roleRows, stats] = await Promise.all([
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
		db.select().from(forumCategoryRole),
		db
			.select({ categoryId: forumTopic.categoryId, n: count(), last: max(forumTopic.lastPostAt) })
			.from(forumTopic)
			.where(isNull(forumTopic.removedAt))
			.groupBy(forumTopic.categoryId)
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
		const st = stats.find((x) => x.categoryId === c.id);
		if (a.canView)
			out.push({
				id: c.id,
				name: c.name,
				description: c.description,
				sortOrder: c.sortOrder,
				topics: st?.n ?? 0,
				lastActivity: st?.last ? when(st.last) : null,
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

// ============================================================ topics and threads (Phase 8b)
const author = alias(member, 'author');
const lastPoster = alias(member, 'last_poster');

const person = (
	p: { id: string; firstName: string; lastName: string; anonymizedAt: Date | null },
	v: ForumViewer
) => displayName(p, who(v));

export type TopicRow = {
	id: string;
	title: string;
	authorName: string;
	lastActivity: string;
	lastPosterName: string;
	replies: number;
};

/** One page of a category's discussions, newest activity first. Null when the member may not see the category. */
export async function listTopics(db: Db, viewer: ForumViewer, categoryId: string, page: number) {
	const category = await getVisibleCategory(db, viewer, categoryId);
	if (!category) return null;
	const [t] = await db
		.select({ n: count() })
		.from(forumTopic)
		.where(and(eq(forumTopic.categoryId, categoryId), isNull(forumTopic.removedAt)));
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / TOPICS_PAGE_SIZE));
	const p = Math.min(Math.max(1, page), pages);
	const list = await db
		.select({
			id: forumTopic.id,
			title: forumTopic.title,
			postCount: forumTopic.postCount,
			lastPostAt: forumTopic.lastPostAt,
			aId: author.id,
			aFirst: author.firstName,
			aLast: author.lastName,
			aAnon: author.anonymizedAt,
			lId: lastPoster.id,
			lFirst: lastPoster.firstName,
			lLast: lastPoster.lastName,
			lAnon: lastPoster.anonymizedAt
		})
		.from(forumTopic)
		.innerJoin(author, eq(author.id, forumTopic.createdBy))
		.innerJoin(lastPoster, eq(lastPoster.id, forumTopic.lastPostBy))
		.where(and(eq(forumTopic.categoryId, categoryId), isNull(forumTopic.removedAt)))
		.orderBy(desc(forumTopic.lastPostAt), desc(forumTopic.id))
		.limit(TOPICS_PAGE_SIZE)
		.offset((p - 1) * TOPICS_PAGE_SIZE);
	const topics: TopicRow[] = list.map((r) => ({
		id: r.id,
		title: r.title,
		authorName: person(
			{ id: r.aId, firstName: r.aFirst, lastName: r.aLast, anonymizedAt: r.aAnon },
			viewer
		),
		lastActivity: when(r.lastPostAt),
		lastPosterName: person(
			{ id: r.lId, firstName: r.lFirst, lastName: r.lLast, anonymizedAt: r.lAnon },
			viewer
		),
		replies: Math.max(0, r.postCount - 1)
	}));
	return { category, topics, total, pages, page: p };
}

/** A discussion with the member's access to its category, or null: removed, missing and "in a category you may not see" all look the same. */
export async function getVisibleTopic(db: Db, viewer: ForumViewer, topicId: string) {
	if (!isUuid(topicId)) return null;
	const [t] = await db
		.select()
		.from(forumTopic)
		.where(and(eq(forumTopic.id, topicId), isNull(forumTopic.removedAt)))
		.limit(1);
	if (!t) return null;
	const category = await getVisibleCategory(db, viewer, t.categoryId);
	if (!category) return null;
	return {
		topic: {
			id: t.id,
			title: t.title,
			categoryId: t.categoryId,
			postCount: t.postCount,
			createdBy: t.createdBy
		},
		category
	};
}

export type PostView = {
	id: string;
	body: string;
	authorName: string;
	when: string;
	edited: boolean;
	editedByModerator: boolean;
	editedWhen: string | null;
	mine: boolean;
	isOpening: boolean;
};

export async function getThread(db: Db, viewer: ForumViewer, topicId: string, page: number) {
	const head = await getVisibleTopic(db, viewer, topicId);
	if (!head) return null;
	const [{ n }] = await db
		.select({ n: count() })
		.from(forumPost)
		.where(and(eq(forumPost.topicId, topicId), isNull(forumPost.removedAt)));
	const pages = Math.max(1, Math.ceil(n / POSTS_PAGE_SIZE));
	const p = Math.min(Math.max(1, page), pages);
	const rows = await db
		.select({
			id: forumPost.id,
			body: forumPost.body,
			isOpening: forumPost.isOpening,
			createdAt: forumPost.createdAt,
			editedAt: forumPost.editedAt,
			editedByModerator: forumPost.editedByModerator,
			memberId: forumPost.memberId,
			mId: member.id,
			first: member.firstName,
			last: member.lastName,
			anon: member.anonymizedAt
		})
		.from(forumPost)
		.innerJoin(member, eq(member.id, forumPost.memberId))
		.where(and(eq(forumPost.topicId, topicId), isNull(forumPost.removedAt)))
		.orderBy(asc(forumPost.createdAt), asc(forumPost.id))
		.limit(POSTS_PAGE_SIZE)
		.offset((p - 1) * POSTS_PAGE_SIZE);
	const posts: PostView[] = rows.map((r) => ({
		id: r.id,
		body: r.body,
		authorName: person(
			{ id: r.mId, firstName: r.first, lastName: r.last, anonymizedAt: r.anon },
			viewer
		),
		when: when(r.createdAt),
		edited: r.editedAt !== null,
		editedByModerator: r.editedByModerator,
		editedWhen: r.editedAt ? when(r.editedAt) : null,
		mine: r.memberId === viewer.memberId,
		isOpening: r.isOpening
	}));
	return { topic: head.topic, category: head.category, posts, total: n, pages, page: p };
}

/** One post for the edit page, with what this member may do with it. Null when the member may not see its discussion. */
export async function getPostForManage(
	db: Db,
	viewer: ForumViewer,
	topicId: string,
	postId: string
) {
	const head = await getVisibleTopic(db, viewer, topicId);
	if (!head || !isUuid(postId)) return null;
	const [p] = await db
		.select()
		.from(forumPost)
		.where(and(eq(forumPost.id, postId), eq(forumPost.topicId, topicId)))
		.limit(1);
	if (!p || p.removedAt !== null) return null;
	const replies = head.topic.postCount > 1;
	const rights = ownPostRights(
		viewer.memberId,
		{ memberId: p.memberId, isOpening: p.isOpening, removed: false },
		replies
	);
	return {
		topic: head.topic,
		category: head.category,
		post: { id: p.id, body: p.body, isOpening: p.isOpening },
		...rights
	};
}

export type RecentTopic = {
	id: string;
	title: string;
	categoryName: string;
	lastPosterName: string;
	lastActivity: string;
};

/** The newest discussions across the categories this member may see (dashboard panel). */
export async function recentTopics(db: Db, viewer: ForumViewer, limit = 5): Promise<RecentTopic[]> {
	const cats = await visibleCategories(db, viewer);
	if (cats.length === 0) return [];
	const names = new Map(cats.map((c) => [c.id, c.name]));
	const list = await db
		.select({
			id: forumTopic.id,
			title: forumTopic.title,
			categoryId: forumTopic.categoryId,
			lastPostAt: forumTopic.lastPostAt,
			lId: lastPoster.id,
			lFirst: lastPoster.firstName,
			lLast: lastPoster.lastName,
			lAnon: lastPoster.anonymizedAt
		})
		.from(forumTopic)
		.innerJoin(lastPoster, eq(lastPoster.id, forumTopic.lastPostBy))
		.where(and(inArray(forumTopic.categoryId, [...names.keys()]), isNull(forumTopic.removedAt)))
		.orderBy(desc(forumTopic.lastPostAt), desc(forumTopic.id))
		.limit(limit);
	return list.map((r) => ({
		id: r.id,
		title: r.title,
		categoryName: names.get(r.categoryId) ?? '',
		lastPosterName: person(
			{ id: r.lId, firstName: r.lFirst, lastName: r.lLast, anonymizedAt: r.lAnon },
			viewer
		),
		lastActivity: when(r.lastPostAt)
	}));
}
