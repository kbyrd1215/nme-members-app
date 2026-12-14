import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { PALETTE } from '#lib/events/palette.js';
import { isUuid, validateRaceType } from '#lib/server/races/rules.js';
import { editRaceType, getRaceType, setRaceTypeRetired } from '#lib/server/races/service.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';

const NOTICES: Record<string, string> = {
	saved: 'Saved.',
	retired: 'Race type retired. Existing races keep it; it cannot be chosen for new races.',
	restored: 'Race type restored.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requirePermission(locals, 'race.manage_types');
	if (!isUuid(params.id)) error(404, 'Race type not found');
	const t = await getRaceType(getDb(), params.id);
	if (!t) error(404, 'Race type not found');
	const key = url.searchParams.get('notice');
	return { t, palette: PALETTE, notice: key ? (NOTICES[key] ?? null) : null };
};

type Ev = RequestEvent<{ id: string }>;
function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Race type not found');
	return event.params.id;
}

export const actions = {
	save: guard('race.manage_types', async (event: Ev, auth) => {
		const id = check(event);
		const f = await event.request.formData();
		const values = {
			name: formString(f, 'name'),
			shortLabel: formString(f, 'shortLabel'),
			color: formString(f, 'color'),
			sortOrder: formString(f, 'sortOrder')
		};
		const v = validateRaceType(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editRaceType(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/race-types/${id}?notice=saved`);
	}),

	retire: guard('race.manage_types', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setRaceTypeRetired(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, true);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/race-types/${id}?notice=retired`);
	}),

	restore: guard('race.manage_types', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setRaceTypeRetired(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, false);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/race-types/${id}?notice=restored`);
	})
} satisfies Actions;
