import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAnyPermission, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { MANAGE_PERMISSION } from '#lib/documents/kinds.js';
import { DOCUMENT_PERMISSIONS } from '#lib/server/documents/permissions.js';
import { issueTicket, kindForRequest } from '#lib/server/documents/service.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';

/** Step 1 of a document upload: a short-lived signed address, only for someone who manages that kind of document. */
export const POST: RequestHandler = async (event) => {
	const a = requireAnyPermission(event.locals, DOCUMENT_PERMISSIONS);
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	let kind = '';
	let fileName = '';
	let size = 0;
	let documentId: string | null = null;
	try {
		const b: unknown = await event.request.json();
		if (!b || typeof b !== 'object') throw new Error('bad body');
		if ('kind' in b && typeof b.kind === 'string') kind = b.kind;
		if ('fileName' in b && typeof b.fileName === 'string') fileName = b.fileName;
		if ('size' in b && typeof b.size === 'number') size = b.size;
		if ('documentId' in b && typeof b.documentId === 'string') documentId = b.documentId;
	} catch {
		return json({ message: 'Request refused.' }, { status: 400 });
	}
	const db = getDb();
	try {
		const real = await kindForRequest(db, kind, documentId);
		if (!real) return json({ message: 'That document was not found.' }, { status: 400 });
		requirePermission(event.locals, MANAGE_PERMISSION[real]);
		return json(
			await issueTicket(
				db,
				{ memberId: a.memberId, ip: ipOf(event) },
				{ kind, fileName, size, documentId }
			)
		);
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
