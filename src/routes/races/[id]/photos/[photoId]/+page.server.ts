import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { removeRacePhoto } from '#lib/server/races/photos.js';
import { isUuid } from '#lib/server/races/rules.js';
import { RaceForbidden } from '#lib/server/races/service.js';
import { getPhoto, getRace, raceViewer } from '#lib/server/races/visible.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'races');
	if (!isUuid(params.id) || !isUuid(params.photoId)) error(404, 'Photograph not found');
	const viewer = raceViewer(a);
	const db = getDb();
	const [r, photo] = await Promise.all([
		getRace(db, viewer, params.id),
		getPhoto(db, viewer, params.id, params.photoId)
	]);
	if (!r || !photo) error(404, 'Photograph not found');
	return {
		race: { id: r.race.id, name: r.race.name },
		photo,
		canRemove: photo.mine || viewer.canManage,
		byManager: !photo.mine && viewer.canManage
	};
};

type Ev = RequestEvent<{ id: string; photoId: string }>;

// The owner, or a manager (race.manage, read from the database for this request). The check itself lives in removeRacePhoto.
export const actions = {
	remove: async (event: Ev) => {
		const a = requireSection(event.locals, 'races');
		if (!isUuid(event.params.id) || !isUuid(event.params.photoId))
			error(404, 'Photograph not found');
		try {
			await removeRacePhoto(
				getDb(),
				{ memberId: a.memberId, ip: ipOf(event), canManage: a.permissions.has('race.manage') },
				event.params.id,
				event.params.photoId
			);
		} catch (e) {
			if (e instanceof RaceForbidden) error(403, e.message);
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, `/races/${event.params.id}?notice=photo_removed`);
	}
} satisfies Actions;
