import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';
import { issueRacePhotoUpload } from '#lib/server/races/photos.js';
import { isUuid } from '#lib/server/races/rules.js';

/** Step 1: two short-lived signed upload addresses for the signed-in member, on a race that has started. */
export const POST: RequestHandler = async (event) => {
	const a = requireSection(event.locals, 'races');
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	if (!isUuid(event.params.id)) error(404, 'Race not found');
	try {
		return json(
			await issueRacePhotoUpload(
				getDb(),
				{ memberId: a.memberId, ip: ipOf(event) },
				event.params.id
			)
		);
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
