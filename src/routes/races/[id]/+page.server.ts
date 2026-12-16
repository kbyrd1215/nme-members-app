import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requirePermission, requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { clubToday } from '#lib/events/dates.js';
import { finishParts, hasStarted, isInProgress } from '#lib/races/rules.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { readEntryForm } from '#lib/server/races/forms.js';
import { canEditRace, isUuid } from '#lib/server/races/rules.js';
import { RaceForbidden, removeEntry, saveEntry } from '#lib/server/races/service.js';
import { storageConfigured } from '#lib/server/storage/r2.js';
import { photosLeft } from '#lib/races/photos.js';
import { getRace, listPhotos, memberPicker, raceViewer } from '#lib/server/races/visible.js';

const NOTICES: Record<string, string> = {
	created: 'Race added. You can add your own entry below.',
	saved: 'Your entry was saved.',
	left: 'You have left this race.',
	photo_removed: 'Photograph removed.',
	updated: 'Race details saved.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireSection(locals, 'races');
	// A bad id and a missing race give the same answer.
	if (!isUuid(params.id)) error(404, 'Race not found');
	const viewer = raceViewer(a);
	const db = getDb();
	const r = await getRace(db, viewer, params.id);
	if (!r) error(404, 'Race not found');
	const today = clubToday();
	const key = url.searchParams.get('notice');
	const started = hasStarted(r.race.startsOn, today);
	const photoPage = Number(url.searchParams.get('photos'));
	const album = started
		? await listPhotos(
				db,
				viewer,
				params.id,
				Number.isInteger(photoPage) && photoPage > 0 ? photoPage : 1
			)
		: null;
	const picker = viewer.canManage
		? await memberPicker(
				db,
				viewer,
				r.entries.map((e) => e.memberId)
			)
		: [];
	const mine = r.mine;
	return {
		race: r.race,
		entries: r.entries,
		started,
		album,
		photosLeft: photosLeft(album?.mineCount ?? 0),
		photosEnabled: storageConfigured(),
		inProgress: isInProgress(r.race, today),
		canManage: viewer.canManage,
		canEdit: canEditRace({ memberId: a.memberId, canManage: viewer.canManage }, r.race),
		picker,
		mine,
		myValues: mine
			? {
					distance: mine.distance ?? '',
					...finishParts(mine.finishSeconds),
					result: mine.result ?? '',
					comments: mine.comments ?? ''
				}
			: null,
		distances: [
			...new Set(r.entries.map((e) => e.distance).filter((d): d is string => typeof d === 'string'))
		],
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;

function context(event: Ev) {
	const a = requireSection(event.locals, 'races');
	if (!isUuid(event.params.id)) error(404, 'Race not found');
	return {
		a,
		actor: { memberId: a.memberId, ip: ipOf(event), canManage: a.permissions.has('race.manage') }
	};
}

// The member id always comes from the session; only a manager (race.manage, checked first) may name another member.
export const actions = {
	saveMine: async (event: Ev) => {
		const { a, actor } = context(event);
		const values = readEntryForm(await event.request.formData());
		try {
			await saveEntry(getDb(), actor, event.params.id, a.memberId, values);
		} catch (e) {
			if (e instanceof RaceForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/races/${event.params.id}?notice=saved`);
	},

	leave: async (event: Ev) => {
		const { a, actor } = context(event);
		await removeEntry(getDb(), actor, event.params.id, a.memberId);
		redirect(303, `/races/${event.params.id}?notice=left`);
	},

	addMember: async (event: Ev) => {
		requirePermission(event.locals, 'race.manage');
		const { actor } = context(event);
		const memberId = formString(await event.request.formData(), 'memberId');
		if (!isUuid(memberId))
			return fail(400, { message: 'Choose a member from the list.', values: null });
		try {
			await saveEntry(getDb(), actor, event.params.id, memberId, {
				distance: '',
				h: '',
				m: '',
				s: '',
				result: '',
				comments: ''
			});
		} catch (e) {
			if (e instanceof RaceForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/races/${event.params.id}/entries/${memberId}?notice=added`);
	}
} satisfies Actions;
