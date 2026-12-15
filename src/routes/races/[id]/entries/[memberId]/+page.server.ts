import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requirePermission, requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { clubToday } from '#lib/events/dates.js';
import { finishParts, hasStarted } from '#lib/races/rules.js';
import { DomainError } from '#lib/server/members/errors.js';
import { readEntryForm } from '#lib/server/races/forms.js';
import { isUuid } from '#lib/server/races/rules.js';
import { RaceForbidden, removeEntry, saveEntry } from '#lib/server/races/service.js';
import { getRace, raceViewer } from '#lib/server/races/visible.js';

type Ev = RequestEvent<{ id: string; memberId: string }>;

// A manager correcting another member's entry. Everything here needs race.manage, checked before anything else.
function context(event: Ev) {
	const a = requireSection(event.locals, 'races');
	requirePermission(event.locals, 'race.manage');
	if (!isUuid(event.params.id) || !isUuid(event.params.memberId)) error(404, 'Entry not found');
	return { a, actor: { memberId: a.memberId, ip: ipOf(event), canManage: true } };
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireSection(locals, 'races');
	requirePermission(locals, 'race.manage');
	if (!isUuid(params.id) || !isUuid(params.memberId)) error(404, 'Entry not found');
	const r = await getRace(getDb(), raceViewer(a), params.id);
	const e = r?.entries.find((x) => x.memberId === params.memberId);
	if (!r || !e) error(404, 'Entry not found');
	return {
		race: { id: r.race.id, name: r.race.name },
		entry: e,
		started: hasStarted(r.race.startsOn, clubToday()),
		values: {
			distance: e.distance ?? '',
			...finishParts(e.finishSeconds),
			result: e.result ?? '',
			comments: e.comments ?? ''
		},
		notice:
			url.searchParams.get('notice') === 'added'
				? 'Member added. Fill in their entry if you have the details.'
				: url.searchParams.get('notice') === 'saved'
					? 'Entry saved.'
					: null
	};
};

export const actions = {
	save: async (event: Ev) => {
		const { actor } = context(event);
		const values = readEntryForm(await event.request.formData());
		try {
			await saveEntry(getDb(), actor, event.params.id, event.params.memberId, values);
		} catch (e) {
			if (e instanceof RaceForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/races/${event.params.id}/entries/${event.params.memberId}?notice=saved`);
	},

	remove: async (event: Ev) => {
		const { actor } = context(event);
		await removeEntry(getDb(), actor, event.params.id, event.params.memberId);
		redirect(303, `/races/${event.params.id}`);
	}
} satisfies Actions;
