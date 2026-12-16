import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { createTopic } from '#lib/server/forum/posts.js';
import { validateNewTopic } from '#lib/server/forum/rules.js';
import { forumViewer, getVisibleCategory } from '#lib/server/forum/visible.js';

/** The category must be visible (otherwise it looks missing) and the member must be allowed to start discussions in it. */
async function startableCategory(locals: App.Locals, id: string) {
	const a = requireSection(locals, 'forum');
	const c = await getVisibleCategory(getDb(), forumViewer(a), id);
	if (!c) error(404, 'Category not found');
	if (!c.canStart) error(403, 'You cannot start discussions in this category.');
	return { a, c };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { c } = await startableCategory(locals, params.id);
	return { category: { id: c.id, name: c.name } };
};

export const actions = {
	create: async (event) => {
		const { a, c } = await startableCategory(event.locals, event.params.id);
		const f = await event.request.formData();
		const values = { title: formString(f, 'title'), body: formString(f, 'body') };
		const v = validateNewTopic(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		const id = await createTopic(getDb(), { memberId: a.memberId, ip: ipOf(event) }, c.id, v.value);
		redirect(303, `/forum/t/${id}`);
	}
} satisfies Actions;
