// Topics and posts: the write side (Phase 8b). The caller has already checked, through visible.ts, that the member may see
// the category (and for a new discussion, may start one there). The rules about WHOSE post it is are checked here.
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { forumPost, forumTopic } from '../db/identity-schema.js';
import { DomainError } from '../members/errors.js';
import { ownPostRights, threadPage } from './rules.js';

export class ForumForbidden extends Error {
	constructor(message = 'You cannot do that.') {
		super(message);
		this.name = 'ForumForbidden';
	}
}

export type ForumActor = { memberId: string; ip: string | null };

/** A new discussion with its opening post, in one transaction. */
export async function createTopic(
	db: Db,
	actor: ForumActor,
	categoryId: string,
	v: { title: string; body: string }
): Promise<string> {
	return db.transaction(async (tx) => {
		const now = new Date();
		const [t] = await tx
			.insert(forumTopic)
			.values({
				categoryId,
				title: v.title,
				createdBy: actor.memberId,
				createdAt: now,
				postCount: 1,
				lastPostAt: now,
				lastPostBy: actor.memberId
			})
			.returning({ id: forumTopic.id });
		await tx.insert(forumPost).values({
			topicId: t.id,
			memberId: actor.memberId,
			body: v.body,
			isOpening: true,
			createdAt: now
		});
		return t.id;
	});
}

/** A reply. The counter update and the insert are one transaction, and the counter uses post_count + 1, so two replies at once both count. */
export async function addReply(
	db: Db,
	actor: ForumActor,
	topicId: string,
	body: string
): Promise<{ postId: string; page: number }> {
	return db.transaction(async (tx) => {
		const now = new Date();
		const [t] = await tx
			.update(forumTopic)
			.set({
				postCount: sql`${forumTopic.postCount} + 1`,
				lastPostAt: now,
				lastPostBy: actor.memberId
			})
			.where(and(eq(forumTopic.id, topicId), isNull(forumTopic.removedAt)))
			.returning({ postCount: forumTopic.postCount });
		if (!t) throw new DomainError('That discussion was not found.');
		const [p] = await tx
			.insert(forumPost)
			.values({ topicId, memberId: actor.memberId, body, createdAt: now })
			.returning({ id: forumPost.id });
		return { postId: p.id, page: threadPage(t.postCount) };
	});
}

async function ownPost(tx: Pick<Db, 'select'>, actor: ForumActor, topicId: string, postId: string) {
	const [p] = await tx
		.select()
		.from(forumPost)
		.where(and(eq(forumPost.id, postId), eq(forumPost.topicId, topicId)))
		.limit(1);
	if (!p) throw new DomainError('That post was not found.');
	return p;
}

/** The author edits their own post at any time; it then shows "edited". The title can change with the opening post. */
export async function editOwnPost(
	db: Db,
	actor: ForumActor,
	topicId: string,
	postId: string,
	v: { body: string; title: string | null }
): Promise<void> {
	await db.transaction(async (tx) => {
		const p = await ownPost(tx, actor, topicId, postId);
		const rights = ownPostRights(
			actor.memberId,
			{ memberId: p.memberId, isOpening: p.isOpening, removed: p.removedAt !== null },
			false
		);
		if (!rights.canEdit) throw new ForumForbidden('Only the author can edit this post.');
		await tx
			.update(forumPost)
			.set({ body: v.body, editedAt: new Date(), editedByModerator: false })
			.where(eq(forumPost.id, postId));
		if (p.isOpening && v.title !== null)
			await tx.update(forumTopic).set({ title: v.title }).where(eq(forumTopic.id, topicId));
	});
}

/**
 * The author deletes their own post for good. A reply can go any time. The opening post (the whole discussion) can go only
 * while nobody has replied; the check and the delete are one statement, so a reply arriving at the same moment wins.
 */
export async function deleteOwnPost(
	db: Db,
	actor: ForumActor,
	topicId: string,
	postId: string
): Promise<{ topicDeleted: boolean; categoryId: string }> {
	return db.transaction(async (tx) => {
		const p = await ownPost(tx, actor, topicId, postId);
		const [t] = await tx
			.select({ categoryId: forumTopic.categoryId })
			.from(forumTopic)
			.where(eq(forumTopic.id, topicId))
			.limit(1);
		if (!t) throw new DomainError('That discussion was not found.');
		if (p.memberId !== actor.memberId)
			throw new ForumForbidden('Only the author can delete this post.');
		if (p.removedAt !== null) throw new DomainError('That post was not found.');
		if (p.isOpening) {
			const gone = await tx
				.delete(forumTopic)
				.where(
					and(
						eq(forumTopic.id, topicId),
						sql`not exists (select 1 from forum_post where forum_post.topic_id = ${topicId} and forum_post.id <> ${postId})`
					)
				)
				.returning({ id: forumTopic.id });
			if (gone.length === 0)
				throw new DomainError(
					'Someone has replied, so this discussion can no longer be deleted. A moderator can remove it.'
				);
			return { topicDeleted: true, categoryId: t.categoryId };
		}
		await tx.delete(forumPost).where(eq(forumPost.id, postId));
		await recount(tx, topicId);
		return { topicDeleted: false, categoryId: t.categoryId };
	});
}

/** Recalculates the counters from the posts that are not removed (used after a post is deleted). */
export async function recount(tx: Pick<Db, 'select' | 'update'>, topicId: string): Promise<void> {
	const [n] = await tx
		.select({ n: count() })
		.from(forumPost)
		.where(and(eq(forumPost.topicId, topicId), isNull(forumPost.removedAt)));
	const [last] = await tx
		.select({ at: forumPost.createdAt, by: forumPost.memberId })
		.from(forumPost)
		.where(and(eq(forumPost.topicId, topicId), isNull(forumPost.removedAt)))
		.orderBy(desc(forumPost.createdAt), desc(forumPost.id))
		.limit(1);
	if (!last) return;
	await tx
		.update(forumTopic)
		.set({ postCount: n?.n ?? 1, lastPostAt: last.at, lastPostBy: last.by })
		.where(eq(forumTopic.id, topicId));
}
