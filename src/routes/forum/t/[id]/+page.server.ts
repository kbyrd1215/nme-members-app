import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { addReply, ForumForbidden } from '#lib/server/forum/posts.js';
import { setPostRemoved, setTopicRemoved } from '#lib/server/forum/moderation.js';
import { pageNumber, validateBody } from '#lib/server/forum/rules.js';
import { forumViewer, getThread, getVisibleTopic } from '#lib/server/forum/visible.js';
import { DomainError } from '#lib/server/members/errors.js';

const NOTICES: Record<string, string> = {
	created: 'Your discussion was posted.',
	saved: 'Your post was saved.',
	deleted: 'Your reply was deleted.',
	modsaved: 'The post was changed and marked as edited by a moderator.',
	removed: 'Removed. Members can no longer see it; you can restore it.',
	restored: 'Restored.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireSection(locals, 'forum');
	// A discussion in a category the member may not see answers exactly like one that does not exist.
	const t = await getThread(
		getDb(),
		forumViewer(a),
		params.id,
		pageNumber(url.searchParams.get('page'))
	);
	if (!t) error(404, 'Discussion not found');
	const key = url.searchParams.get('notice');
	return {
		topic: t.topic,
		category: { id: t.category.id, name: t.category.name },
		canModerate: t.category.canModerate,
		posts: t.posts,
		total: t.total,
		pages: t.pages,
		page: t.page,
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

export const actions = {
	reply: async (event) => {
		const a = requireSection(event.locals, 'forum');
		const head = await getVisibleTopic(getDb(), forumViewer(a), event.params.id);
		if (!head) error(404, 'Discussion not found');
		const values = { body: formString(await event.request.formData(), 'body') };
		const v = validateBody(values.body);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			const r = await addReply(
				getDb(),
				{ memberId: a.memberId, ip: ipOf(event) },
				head.topic.id,
				v.value
			);
			redirect(303, `/forum/t/${head.topic.id}?page=${r.page}#post-${r.postId}`);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
	},

	// Moderator actions. A member who cannot see the category gets "not found"; one who can see it but does not moderate it is refused.
	removePost: async (event) =>
		moderate(
			event,
			async (actor, head, f) =>
				setPostRemoved(
					getDb(),
					actor,
					head.category.id,
					head.topic.id,
					formString(f, 'postId'),
					true
				),
			'removed'
		),
	restorePost: async (event) =>
		moderate(
			event,
			async (actor, head, f) =>
				setPostRemoved(
					getDb(),
					actor,
					head.category.id,
					head.topic.id,
					formString(f, 'postId'),
					false
				),
			'restored'
		),
	removeTopic: async (event) =>
		moderate(
			event,
			async (actor, head) => setTopicRemoved(getDb(), actor, head.category.id, head.topic.id, true),
			'removed'
		),
	restoreTopic: async (event) =>
		moderate(
			event,
			async (actor, head) =>
				setTopicRemoved(getDb(), actor, head.category.id, head.topic.id, false),
			'restored'
		)
} satisfies Actions;

type Head = NonNullable<Awaited<ReturnType<typeof getVisibleTopic>>>;

async function moderate(
	event: RequestEvent<{ id: string }>,
	run: (actor: { memberId: string; ip: string | null }, head: Head, f: FormData) => Promise<void>,
	notice: string
) {
	const a = requireSection(event.locals, 'forum');
	const head = await getVisibleTopic(getDb(), forumViewer(a), event.params.id, true);
	if (!head) error(404, 'Discussion not found');
	if (!head.category.canModerate) error(403, 'Only moderators of this category can do that.');
	const f = await event.request.formData();
	try {
		await run({ memberId: a.memberId, ip: ipOf(event) }, head, f);
	} catch (e) {
		if (e instanceof ForumForbidden) error(403, e.message);
		if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
		throw e;
	}
	redirect(
		303,
		`/forum/t/${head.topic.id}?page=${pageNumber(formString(f, 'page'))}&notice=${notice}`
	);
}
