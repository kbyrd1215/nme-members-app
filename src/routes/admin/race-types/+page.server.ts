import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { PALETTE } from '#lib/events/palette.js';
import { validateRaceType } from '#lib/server/races/rules.js';
import { createRaceType, listRaceTypes } from '#lib/server/races/service.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'race.manage_types');
	const types = await listRaceTypes(getDb());
	return {
		types,
		palette: PALETTE,
		notice: url.searchParams.get('notice') === 'created' ? 'Race type added.' : null
	};
};

export const actions = {
	create: guard('race.manage_types', async (event, auth) => {
		const f = await event.request.formData();
		const values = {
			name: formString(f, 'name'),
			shortLabel: formString(f, 'shortLabel'),
			color: formString(f, 'color')
		};
		const v = validateRaceType({ ...values, sortOrder: '0' });
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await createRaceType(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, '/admin/race-types?notice=created');
	})
} satisfies Actions;
