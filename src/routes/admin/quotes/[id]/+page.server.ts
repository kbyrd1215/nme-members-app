import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { QUOTE_AUTHOR_MAX, QUOTE_TEXT_MAX, validateQuote } from '#lib/server/quotes/rules.js';
import { editQuote, getQuote } from '#lib/server/quotes/service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	requirePermission(locals, 'quote.manage');
	if (!UUID.test(params.id)) error(404, 'Quote not found');
	const q = await getQuote(getDb(), params.id);
	if (!q) error(404, 'Quote not found');
	return { q, limits: { text: QUOTE_TEXT_MAX, author: QUOTE_AUTHOR_MAX } };
};

type Ev = RequestEvent<{ id: string }>;

export const actions = {
	save: guard('quote.manage', async (event: Ev, auth) => {
		if (!UUID.test(event.params.id)) error(404, 'Quote not found');
		const f = await event.request.formData();
		const values = { text: formString(f, 'text'), author: formString(f, 'author') };
		const v = validateQuote(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editQuote(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				event.params.id,
				v.value
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, '/admin/quotes?notice=saved');
	})
} satisfies Actions;
