import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { readRaceForm } from '#lib/server/races/forms.js';
import { validateRace } from '#lib/server/races/rules.js';
import { createRace, listRaceTypeOptions } from '#lib/server/races/service.js';
import { suggestSimilar } from '#lib/server/races/visible.js';

export const load: PageServerLoad = async ({ locals }) => {
	requireSection(locals, 'races');
	return { types: await listRaceTypeOptions(getDb()) };
};

export const actions = {
	// The creator is always the signed-in member. Before saving, similar existing races are offered so one real race stays one record.
	create: async (event) => {
		const a = requireSection(event.locals, 'races');
		const f = await event.request.formData();
		const values = readRaceForm(f);
		const v = validateRace(values);
		if (!v.ok) return fail(400, { message: v.message, values, similar: [] });
		const db = getDb();
		if (formString(f, 'confirm') !== '1') {
			const similar = await suggestSimilar(db, v.value);
			if (similar.length) return fail(400, { message: null, values, similar });
		}
		try {
			const id = await createRace(db, { memberId: a.memberId, ip: ipOf(event) }, v.value);
			redirect(303, `/races/${id}?notice=created`);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values, similar: [] });
			throw e;
		}
	}
} satisfies Actions;
