import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSignedIn } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';
import { issueUpload } from '#lib/server/profiles/photos.js';

/** Step 1 of a photograph upload: returns a short-lived signed address for the signed-in member only. */
export const POST: RequestHandler = async (event) => {
	const a = requireSignedIn(event.locals);
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	try {
		return json(await issueUpload(getDb(), { memberId: a.memberId, ip: ipOf(event) }));
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
