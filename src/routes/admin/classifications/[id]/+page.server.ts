import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import type { AuthContext } from '#lib/server/auth/session.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import * as access from '#lib/server/access/service.js';

const NOTICES: Record<string, string> = {
	created: 'Classification created. Choose which sections it can open.',
	saved: 'Saved.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requirePermission(locals, 'access.configure');
	const db = getDb();
	const c = await access.getClassification(db, params.id);
	if (!c) error(404, 'Classification not found');
	const key = url.searchParams.get('notice');
	return {
		classification: c,
		sections: await access.listSections(db),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;
const actor = (event: Ev, a: AuthContext) => ({
	memberId: a.memberId,
	ip: ipOf(event),
	permissions: a.permissions,
	sections: a.sections
});

async function run(fn: () => Promise<unknown>, id: string) {
	try {
		await fn();
	} catch (e) {
		if (e instanceof DomainError) return fail(400, { message: e.message });
		throw e;
	}
	redirect(303, `/admin/classifications/${id}?notice=saved`);
}

export const actions = {
	details: guard('access.configure', async (event: Ev, auth) => {
		const f = await event.request.formData();
		return run(
			() =>
				access.updateClassification(getDb(), actor(event, auth), event.params.id, {
					name: formString(f, 'name'),
					description: formString(f, 'description'),
					requires2fa: f.get('requires2fa') === 'on',
					confirmed: f.get('confirmed') === 'on'
				}),
			event.params.id
		);
	}),

	sections: guard('access.configure', async (event: Ev, auth) => {
		const f = await event.request.formData();
		const keys = f.getAll('sections').filter((v): v is string => typeof v === 'string');
		return run(
			() =>
				access.setClassificationSections(
					getDb(),
					actor(event, auth),
					event.params.id,
					keys,
					f.get('confirmed') === 'on'
				),
			event.params.id
		);
	})
} satisfies Actions;
