import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { readArticleForm } from '#lib/server/content/forms.js';
import { isKind, validateArticle } from '#lib/server/content/rules.js';
import { authorChoices, saveArticle } from '#lib/server/content/service.js';
import { DomainError } from '#lib/server/members/errors.js';
import { clubToday } from '#lib/events/dates.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requirePermission(locals, 'content.manage');
	const kind = url.searchParams.get('kind') ?? '';
	return {
		kind: isKind(kind) ? kind : ('news' as const),
		authors: await authorChoices(getDb()),
		me: a.memberId,
		today: clubToday()
	};
};

export const actions = {
	create: guard('content.manage', async (event, auth) => {
		const f = await event.request.formData();
		const kind = formString(f, 'kind');
		if (!isKind(kind))
			return fail(400, { message: 'Choose News or Blog.', values: null, kind: 'news' as const });
		const values = readArticleForm(f);
		const publish = formString(f, 'publish') === '1';
		const v = validateArticle(kind, values, publish);
		if (!v.ok) return fail(400, { message: v.message, values, kind });
		let id: string;
		try {
			id = await saveArticle(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				kind,
				null,
				v.value,
				publish
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values, kind });
			throw e;
		}
		redirect(303, `/admin/content/${id}?notice=${publish ? 'published' : 'created'}`);
	})
} satisfies Actions;
