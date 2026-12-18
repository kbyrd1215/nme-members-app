import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';
import { isUuid } from '#lib/server/content/rules.js';
import { issueCoverUpload } from '#lib/server/content/cover.js';

/** Step 1: two short-lived signed upload addresses, for a member who manages the News and Blog. */
export const POST: RequestHandler = async (event) => {
	const a = requirePermission(event.locals, 'content.manage');
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	if (!isUuid(event.params.id)) error(404, 'Article not found');
	try {
		return json(
			await issueCoverUpload(getDb(), { memberId: a.memberId, ip: ipOf(event) }, event.params.id)
		);
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
