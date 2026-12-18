import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';
import { isUuid } from '#lib/server/content/rules.js';
import { confirmCover } from '#lib/server/content/cover.js';

/** Step 2: the server checks both uploaded files itself (size and JPEG signature) before the photograph exists. */
export const POST: RequestHandler = async (event) => {
	const a = requirePermission(event.locals, 'content.manage');
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	if (!isUuid(event.params.id)) error(404, 'Article not found');
	let ticketId = '';
	let alt = '';
	try {
		const body: unknown = await event.request.json();
		if (body && typeof body === 'object') {
			if ('ticketId' in body && typeof body.ticketId === 'string') ticketId = body.ticketId;
			if ('alt' in body && typeof body.alt === 'string') alt = body.alt.slice(0, 1000);
		}
	} catch {
		return json({ message: 'Request refused.' }, { status: 400 });
	}
	try {
		await confirmCover(
			getDb(),
			{ memberId: a.memberId, ip: ipOf(event) },
			event.params.id,
			ticketId,
			alt
		);
		return json({ ok: true });
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
