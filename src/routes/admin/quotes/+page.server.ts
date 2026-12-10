import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { parsePage } from '#lib/server/notifications/rules.js';
import { QUOTE_AUTHOR_MAX, QUOTE_TEXT_MAX, validateQuote } from '#lib/server/quotes/rules.js';
import {
	createQuote,
	deleteQuote,
	listQuotes,
	setQuoteActive
} from '#lib/server/quotes/service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTICES: Record<string, string> = {
	created: 'Quote added.',
	saved: 'Quote saved.',
	activated: 'Quote switched on.',
	deactivated: 'Quote switched off. It will not appear on the dashboard.',
	deleted: 'Quote deleted.'
};

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'quote.manage');
	const q = (url.searchParams.get('q') ?? '').slice(0, 100);
	const r = await listQuotes(getDb(), { q, page: parsePage(url.searchParams.get('page')) });
	const key = url.searchParams.get('notice');
	return {
		q,
		...r,
		notice: key ? (NOTICES[key] ?? null) : null,
		limits: { text: QUOTE_TEXT_MAX, author: QUOTE_AUTHOR_MAX }
	};
};

export const actions = {
	create: guard('quote.manage', async (event, auth) => {
		const f = await event.request.formData();
		const values = { text: formString(f, 'text'), author: formString(f, 'author') };
		const v = validateQuote(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		await createQuote(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value);
		redirect(303, '/admin/quotes?notice=created');
	}),

	setActive: guard('quote.manage', async (event, auth) => {
		const f = await event.request.formData();
		const id = formString(f, 'id');
		if (!UUID.test(id))
			return fail(400, { message: 'That quote could not be found.', values: null });
		const active = formString(f, 'active') === 'true';
		try {
			await setQuoteActive(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, active);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/quotes?notice=${active ? 'activated' : 'deactivated'}`);
	}),

	remove: guard('quote.manage', async (event, auth) => {
		const id = formString(await event.request.formData(), 'id');
		if (!UUID.test(id))
			return fail(400, { message: 'That quote could not be found.', values: null });
		try {
			await deleteQuote(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, '/admin/quotes?notice=deleted');
	})
} satisfies Actions;
