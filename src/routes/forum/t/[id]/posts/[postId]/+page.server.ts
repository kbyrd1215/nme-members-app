import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { moderatorEditPost } from '#lib/server/forum/moderation.js';
import { deleteOwnPost, editOwnPost, ForumForbidden } from '#lib/server/forum/posts.js';
import { validateBody, validateTitle } from '#lib/server/forum/rules.js';
import { forumViewer, getPostForManage } from '#lib/server/forum/visible.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'forum');
	const r = await getPostForManage(getDb(), forumViewer(a), params.id, params.postId);
	if (!r) error(404, 'Post not found');
	if (!r.canEdit && !r.canModerate)
		error(403, 'Only the author or a moderator can change this post.');
	return {
		topic: { id: r.topic.id, title: r.topic.title },
		post: r.post,
		canDelete: r.canDelete,
		asModerator: !r.canEdit
	};
};

type Ev = RequestEvent<{ id: string; postId: string }>;

async function context(event: Ev) {
	const a = requireSection(event.locals, 'forum');
	// The discussion must be visible to this member (otherwise it looks missing); the author check is in the service.
	const r = await getPostForManage(getDb(), forumViewer(a), event.params.id, event.params.postId);
	if (!r) error(404, 'Post not found');
	return { actor: { memberId: a.memberId, ip: ipOf(event) }, r };
}

export const actions = {
	save: async (event: Ev) => {
		const { actor, r } = await context(event);
		const f = await event.request.formData();
		const values = { body: formString(f, 'body'), title: formString(f, 'title') };
		const b = validateBody(values.body);
		if (!b.ok) return fail(400, { message: b.message, values });
		let title: string | null = null;
		if (r.post.isOpening) {
			const t = validateTitle(values.title);
			if (!t.ok) return fail(400, { message: t.message, values });
			title = t.value;
		}
		try {
			if (r.post.mine) {
				await editOwnPost(getDb(), actor, event.params.id, event.params.postId, {
					body: b.value,
					title
				});
			} else if (r.canModerate) {
				await moderatorEditPost(
					getDb(),
					actor,
					r.category.id,
					event.params.id,
					event.params.postId,
					{ body: b.value, title }
				);
			} else {
				error(403, 'Only the author or a moderator can change this post.');
			}
		} catch (e) {
			if (e instanceof ForumForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/forum/t/${event.params.id}?notice=${r.post.mine ? 'saved' : 'modsaved'}`);
	},

	delete: async (event: Ev) => {
		const { actor } = await context(event);
		const f = await event.request.formData();
		if (formString(f, 'confirm') !== 'yes')
			return fail(400, {
				message: 'Tick the box to confirm that you want to delete this post.',
				values: null
			});
		try {
			const r = await deleteOwnPost(getDb(), actor, event.params.id, event.params.postId);
			if (r.topicDeleted) redirect(303, `/forum/c/${r.categoryId}?notice=deleted`);
		} catch (e) {
			if (e instanceof ForumForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/forum/t/${event.params.id}?notice=deleted`);
	}
} satisfies Actions;
