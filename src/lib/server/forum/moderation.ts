// Moderation (Phase 8c): edit anyone's post, remove and restore posts and discussions. The CALLER has already shown, through
// visible.ts, that the member moderates this category; every function here also checks that the discussion really belongs to
// the category the caller checked, so a request cannot mix a checked category with someone else's discussion.
// Nothing is erased: removal sets removed_at and is reversible. The audit log records ids only, never titles or text.
import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { writeAudit } from '../audit.js';
import { forumPost, forumTopic } from '../db/identity-schema.js';
import { DomainError } from '../members/errors.js';
import { ForumForbidden, recount, type ForumActor } from './posts.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

async function topicIn(tx: Tx, topicId: string, categoryId: string) {
	const [t] = await tx
		.select({
			id: forumTopic.id,
			categoryId: forumTopic.categoryId,
			removedAt: forumTopic.removedAt
		})
		.from(forumTopic)
		.where(eq(forumTopic.id, topicId))
		.limit(1);
	if (!t) throw new DomainError('That discussion was not found.');
	if (t.categoryId !== categoryId) throw new ForumForbidden('You cannot moderate this discussion.');
	return t;
}

async function postIn(tx: Tx, topicId: string, postId: string) {
	const [p] = await tx
		.select()
		.from(forumPost)
		.where(and(eq(forumPost.id, postId), eq(forumPost.topicId, topicId)))
		.limit(1);
	if (!p) throw new DomainError('That post was not found.');
	return p;
}

/** A moderator changes someone else's post (and the title, for an opening post). It then shows "edited by a moderator"; the earlier text is not kept. */
export async function moderatorEditPost(
	db: Db,
	actor: ForumActor,
	categoryId: string,
	topicId: string,
	postId: string,
	v: { body: string; title: string | null }
): Promise<void> {
	await db.transaction(async (tx) => {
		await topicIn(tx, topicId, categoryId);
		const p = await postIn(tx, topicId, postId);
		if (p.removedAt !== null) throw new DomainError('Restore the post before editing it.');
		await tx
			.update(forumPost)
			.set({ body: v.body, editedAt: new Date(), editedByModerator: true })
			.where(eq(forumPost.id, postId));
		if (p.isOpening && v.title !== null)
			await tx.update(forumTopic).set({ title: v.title }).where(eq(forumTopic.id, topicId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'forum.post_edited_by_moderator',
				targetType: 'forum_post',
				targetId: postId,
				detail: { topicId, categoryId },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Removes or restores one reply. The opening post is the discussion itself: use setTopicRemoved. */
export async function setPostRemoved(
	db: Db,
	actor: ForumActor,
	categoryId: string,
	topicId: string,
	postId: string,
	removed: boolean
): Promise<void> {
	await db.transaction(async (tx) => {
		await topicIn(tx, topicId, categoryId);
		const p = await postIn(tx, topicId, postId);
		if (p.isOpening)
			throw new DomainError('Remove the whole discussion instead of its first post.');
		if ((p.removedAt !== null) === removed) return;
		await tx
			.update(forumPost)
			.set(
				removed
					? { removedAt: new Date(), removedBy: actor.memberId }
					: { removedAt: null, removedBy: null }
			)
			.where(eq(forumPost.id, postId));
		await recount(tx, topicId);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: removed ? 'forum.post_removed' : 'forum.post_restored',
				targetType: 'forum_post',
				targetId: postId,
				detail: { topicId, categoryId },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Removes or restores a whole discussion. Its posts are left as they are, so restoring brings everything back. */
export async function setTopicRemoved(
	db: Db,
	actor: ForumActor,
	categoryId: string,
	topicId: string,
	removed: boolean
): Promise<void> {
	await db.transaction(async (tx) => {
		const t = await topicIn(tx, topicId, categoryId);
		if ((t.removedAt !== null) === removed) return;
		await tx
			.update(forumTopic)
			.set(
				removed
					? { removedAt: new Date(), removedBy: actor.memberId }
					: { removedAt: null, removedBy: null }
			)
			.where(eq(forumTopic.id, topicId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: removed ? 'forum.topic_removed' : 'forum.topic_restored',
				targetType: 'forum_topic',
				targetId: topicId,
				detail: { categoryId },
				ipAddress: actor.ip
			},
			tx
		);
	});
}
