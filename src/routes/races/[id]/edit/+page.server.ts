import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { readRaceForm } from '#lib/server/races/forms.js';
import { canDeleteRace, canEditRace, isUuid, validateRace } from '#lib/server/races/rules.js';
import {
	deleteRace,
	deletionFacts,
	editRace,
	listRaceTypeOptions,
	RaceForbidden
} from '#lib/server/races/service.js';
import { getRace, raceViewer } from '#lib/server/races/visible.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'races');
	if (!isUuid(params.id)) error(404, 'Race not found');
	const viewer = raceViewer(a);
	const db = getDb();
	const r = await getRace(db, viewer, params.id);
	if (!r) error(404, 'Race not found');
	const rights = { memberId: a.memberId, canManage: viewer.canManage };
	if (!canEditRace(rights, r.race))
		error(403, 'Only the member who added this race, or a manager, can change it.');
	const [types, facts] = await Promise.all([
		listRaceTypeOptions(db, r.race.typeId),
		deletionFacts(db, r.race.id, r.race.createdBy)
	]);
	return {
		race: r.race,
		values: {
			name: r.race.name,
			raceTypeId: r.race.typeId,
			startsOn: r.race.startsOn,
			endsOn: r.race.endsOn ?? '',
			location: r.race.location ?? '',
			websiteUrl: r.race.websiteUrl ?? ''
		},
		types,
		facts,
		canDelete: canDeleteRace(rights, r.race, facts)
	};
};

type Ev = RequestEvent<{ id: string }>;

function context(event: Ev) {
	const a = requireSection(event.locals, 'races');
	if (!isUuid(event.params.id)) error(404, 'Race not found');
	return { memberId: a.memberId, ip: ipOf(event), canManage: a.permissions.has('race.manage') };
}

export const actions = {
	save: async (event: Ev) => {
		const actor = context(event);
		const values = readRaceForm(await event.request.formData());
		const v = validateRace(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editRace(getDb(), actor, event.params.id, v.value);
		} catch (e) {
			if (e instanceof RaceForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/races/${event.params.id}?notice=updated`);
	},

	delete: async (event: Ev) => {
		const actor = context(event);
		if (formString(await event.request.formData(), 'confirm') !== 'yes')
			return fail(400, {
				message: 'Tick the box to confirm that you want to delete this race.',
				values: null
			});
		try {
			await deleteRace(getDb(), actor, event.params.id);
		} catch (e) {
			if (e instanceof RaceForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, '/races?notice=deleted');
	}
} satisfies Actions;
