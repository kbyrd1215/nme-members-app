import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';
import { isUuid } from '#lib/server/sponsors/rules.js';
import { confirmLogo } from '#lib/server/sponsors/logo.js';

/** Step 2: the server checks the uploaded file itself (size and PNG signature) before the logo exists. */
export const POST: RequestHandler = async (event) => {
	const a = requirePermission(event.locals, 'sponsor.manage');
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	if (!isUuid(event.params.id)) error(404, 'Sponsor not found');
	let ticketId = '';
	try {
		const body: unknown = await event.request.json();
		if (body && typeof body === 'object' && 'ticketId' in body && typeof body.ticketId === 'string')
			ticketId = body.ticketId;
	} catch {
		return json({ message: 'Request refused.' }, { status: 400 });
	}
	try {
		await confirmLogo(
			getDb(),
			{ memberId: a.memberId, ip: ipOf(event) },
			event.params.id,
			ticketId
		);
		return json({ ok: true });
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
