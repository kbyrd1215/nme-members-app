import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { setPostRemoved, setTopicRemoved } from '#lib/server/forum/moderation.js';
import { ForumForbidden } from '#lib/server/forum/posts.js';
import { forumViewer, getVisibleCategory, listRemoved } from '#lib/server/forum/visible.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'forum');
	const r = await listRemoved(getDb(), forumViewer(a), params.id);
	if (!r) error(404, 'Category not found');
	if (!r.allowed) error(403, 'Only moderators of this category can see removed items.');
	return {
		category: { id: r.category.id, name: r.category.name },
		topics: r.topics,
		replies: r.replies
	};
};

async function restore(
	event: RequestEvent<{ id: string }>,
	run: (
		actor: { memberId: string; ip: string | null },
		categoryId: string,
		f: FormData
	) => Promise<void>
) {
	const a = requireSection(event.locals, 'forum');
	const c = await getVisibleCategory(getDb(), forumViewer(a), event.params.id);
	if (!c) error(404, 'Category not found');
	if (!c.canModerate) error(403, 'Only moderators of this category can do that.');
	const f = await event.request.formData();
	try {
		await run({ memberId: a.memberId, ip: ipOf(event) }, c.id, f);
	} catch (e) {
		if (e instanceof ForumForbidden) error(403, e.message);
		if (e instanceof DomainError) return fail(400, { message: e.message });
		throw e;
	}
	redirect(303, `/forum/c/${c.id}/removed`);
}

export const actions = {
	restoreTopic: async (event) =>
		restore(event, (actor, categoryId, f) =>
			setTopicRemoved(getDb(), actor, categoryId, formString(f, 'topicId'), false)
		),
	restorePost: async (event) =>
		restore(event, (actor, categoryId, f) =>
			setPostRemoved(
				getDb(),
				actor,
				categoryId,
				formString(f, 'topicId'),
				formString(f, 'postId'),
				false
			)
		)
} satisfies Actions;
