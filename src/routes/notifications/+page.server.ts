import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSignedIn } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { parseFilter, parsePage } from '#lib/server/notifications/rules.js';
import { listForMember, markAllRead, setRead } from '#lib/server/notifications/service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSignedIn(locals);
	const filter = parseFilter(url.searchParams.get('filter'));
	const r = await listForMember(
		getDb(),
		{ memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') },
		{ filter, page: parsePage(url.searchParams.get('page')) }
	);
	return {
		filter,
		page: r.page,
		pages: r.pages,
		total: r.total,
		items: r.items.map((i) => ({
			...i,
			createdAt: i.createdAt.toISOString(),
			editedAt: i.editedAt ? i.editedAt.toISOString() : null
		}))
	};
};

// The member is always the signed-in member. The only thing taken from the form is which of their own notifications.
export const actions = {
	markRead: async ({ locals, request }) => {
		const a = requireSignedIn(locals);
		const f = await request.formData();
		const id = formString(f, 'id');
		if (!UUID.test(id)) return fail(400, { message: 'That notification could not be found.' });
		await setRead(getDb(), a.memberId, id, true);
		redirect(303, back(f));
	},
	markUnread: async ({ locals, request }) => {
		const a = requireSignedIn(locals);
		const f = await request.formData();
		const id = formString(f, 'id');
		if (!UUID.test(id)) return fail(400, { message: 'That notification could not be found.' });
		await setRead(getDb(), a.memberId, id, false);
		redirect(303, back(f));
	},
	markAll: async ({ locals, request }) => {
		const a = requireSignedIn(locals);
		const f = await request.formData();
		await markAllRead(getDb(), a.memberId);
		redirect(303, back(f));
	}
} satisfies Actions;

/** Returns the member to the same filter and page. */
function back(f: FormData): string {
	return `/notifications?filter=${parseFilter(formString(f, 'filter'))}&page=${parsePage(formString(f, 'page'))}`;
}
