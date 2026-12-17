import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';
import { isUuid } from '#lib/server/sponsors/rules.js';
import { issueLogoUpload } from '#lib/server/sponsors/logo.js';

/** Step 1: one short-lived signed upload address, for a member who manages sponsors. */
export const POST: RequestHandler = async (event) => {
	const a = requirePermission(event.locals, 'sponsor.manage');
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	if (!isUuid(event.params.id)) error(404, 'Sponsor not found');
	try {
		return json(
			await issueLogoUpload(getDb(), { memberId: a.memberId, ip: ipOf(event) }, event.params.id)
		);
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
