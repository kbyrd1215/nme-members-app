import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { addReply } from '#lib/server/forum/posts.js';
import { validateBody } from '#lib/server/forum/rules.js';
import { forumViewer, getThread, getVisibleTopic } from '#lib/server/forum/visible.js';
import { DomainError } from '#lib/server/members/errors.js';

const NOTICES: Record<string, string> = {
	created: 'Your discussion was posted.',
	saved: 'Your post was saved.',
	deleted: 'Your reply was deleted.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireSection(locals, 'forum');
	const n = Number(url.searchParams.get('page'));
	// A discussion in a category the member may not see answers exactly like one that does not exist.
	const t = await getThread(
		getDb(),
		forumViewer(a),
		params.id,
		Number.isInteger(n) && n > 0 ? n : 1
	);
	if (!t) error(404, 'Discussion not found');
	const key = url.searchParams.get('notice');
	return {
		topic: t.topic,
		category: { id: t.category.id, name: t.category.name },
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
	}
} satisfies Actions;
