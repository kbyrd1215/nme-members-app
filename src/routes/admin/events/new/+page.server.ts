import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { readEventForm } from '#lib/server/events/forms.js';
import { validateEvent } from '#lib/server/events/rules.js';
import { createEvent, listTypeOptions } from '#lib/server/events/service.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, 'event.manage');
	return { types: await listTypeOptions(getDb()) };
};

export const actions = {
	create: guard('event.manage', async (event, auth) => {
		const values = readEventForm(await event.request.formData());
		const v = validateEvent(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		let id: string;
		try {
			id = await createEvent(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/events/${id}?notice=created`);
	})
} satisfies Actions;
