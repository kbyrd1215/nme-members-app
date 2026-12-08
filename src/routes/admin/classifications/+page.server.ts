import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import type { AuthContext } from '#lib/server/auth/session.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import * as access from '#lib/server/access/service.js';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, 'access.configure');
	return { classifications: await access.listClassificationsAdmin(getDb()) };
};

const actor = (event: RequestEvent, a: AuthContext) => ({
	memberId: a.memberId,
	ip: ipOf(event),
	permissions: a.permissions,
	sections: a.sections
});

export const actions = {
	create: guard('access.configure', async (event, auth) => {
		const f = await event.request.formData();
		const values = {
			name: formString(f, 'name'),
			description: formString(f, 'description'),
			requires2fa: f.get('requires2fa') === 'on'
		};
		let id: string;
		try {
			id = await access.createClassification(getDb(), actor(event, auth), values);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/classifications/${id}?notice=created`);
	}),

	retire: guard('access.configure', async (event, auth) => {
		const id = formString(await event.request.formData(), 'id');
		try {
			await access.retireClassification(getDb(), actor(event, auth), id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/admin/classifications?notice=retired');
	}),

	restore: guard('access.configure', async (event, auth) => {
		const id = formString(await event.request.formData(), 'id');
		try {
			await access.restoreClassification(getDb(), actor(event, auth), id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/admin/classifications?notice=restored');
	})
} satisfies Actions;
