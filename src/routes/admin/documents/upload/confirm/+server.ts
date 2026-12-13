import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAnyPermission, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { MANAGE_PERMISSION } from '#lib/documents/kinds.js';
import { DOCUMENT_PERMISSIONS } from '#lib/server/documents/permissions.js';
import { confirmUpload, ticketKind, type ConfirmFields } from '#lib/server/documents/service.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isSameOrigin } from '#lib/server/profiles/photo-rules.js';

/** Step 2: the server checks the real file, then creates the document or the next version. */
export const POST: RequestHandler = async (event) => {
	const a = requireAnyPermission(event.locals, DOCUMENT_PERMISSIONS);
	if (!isSameOrigin(event.request.headers.get('origin'), event.url.origin))
		return json({ message: 'Request refused.' }, { status: 403 });
	let ticketId = '';
	const fields: ConfirmFields = {
		title: '',
		documentDate: '',
		description: '',
		restricted: false,
		classificationIds: []
	};
	let hasFields = false;
	try {
		const b: unknown = await event.request.json();
		if (!b || typeof b !== 'object') throw new Error('bad body');
		if ('ticketId' in b && typeof b.ticketId === 'string') ticketId = b.ticketId;
		if ('title' in b && typeof b.title === 'string') {
			hasFields = true;
			fields.title = b.title;
		}
		if ('documentDate' in b && typeof b.documentDate === 'string')
			fields.documentDate = b.documentDate;
		if ('description' in b && typeof b.description === 'string') fields.description = b.description;
		if ('restricted' in b && typeof b.restricted === 'boolean') fields.restricted = b.restricted;
		if ('classificationIds' in b && Array.isArray(b.classificationIds))
			fields.classificationIds = b.classificationIds.filter(
				(x): x is string => typeof x === 'string'
			);
	} catch {
		return json({ message: 'Request refused.' }, { status: 400 });
	}
	const db = getDb();
	try {
		const kind = await ticketKind(db, a.memberId, ticketId);
		if (!kind)
			return json({ message: 'That upload has expired. Choose the file again.' }, { status: 400 });
		requirePermission(event.locals, MANAGE_PERMISSION[kind]);
		const r = await confirmUpload(
			db,
			{ memberId: a.memberId, ip: ipOf(event) },
			ticketId,
			hasFields ? fields : null
		);
		return json({ ok: true, documentId: r.documentId });
	} catch (e) {
		if (e instanceof DomainError) return json({ message: e.message }, { status: 400 });
		throw e;
	}
};
