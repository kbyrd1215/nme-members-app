import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { PALETTE } from '#lib/events/palette.js';
import { validateEventType } from '#lib/server/events/rules.js';
import { createEventType, listEventTypes } from '#lib/server/events/service.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'event.manage_types');
	const types = await listEventTypes(getDb());
	return {
		types,
		palette: PALETTE,
		notice:
			url.searchParams.get('notice') === 'created'
				? 'Event type added. It is visible to all members; open it to change that.'
				: null
	};
};

export const actions = {
	create: guard('event.manage_types', async (event, auth) => {
		const f = await event.request.formData();
		const values = {
			name: formString(f, 'name'),
			shortLabel: formString(f, 'shortLabel'),
			color: formString(f, 'color')
		};
		const v = validateEventType({
			...values,
			sortOrder: '0',
			restricted: false,
			classificationIds: []
		});
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await createEventType(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, '/admin/event-types?notice=created');
	})
} satisfies Actions;
