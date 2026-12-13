import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAnyPermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DOCUMENT_PERMISSIONS } from '#lib/server/documents/permissions.js';
import {
	adminDownloadAddress,
	auditDownload,
	manageableKinds
} from '#lib/server/documents/service.js';
import { document } from '#lib/server/db/identity-schema.js';
import { eq } from 'drizzle-orm';
import { isUuid } from '#lib/server/events/rules.js';

/** Managers download any version of the kinds they manage; everyone else gets "not found" (a kind you do not manage does not exist for you). */
export const GET: RequestHandler = async (event) => {
	const a = requireAnyPermission(event.locals, DOCUMENT_PERMISSIONS);
	const id = event.params.id;
	if (!isUuid(id)) error(404, 'Not found');
	const version = Number(event.url.searchParams.get('version'));
	const db = getDb();
	const kinds = manageableKinds(a.permissions);
	const address = await adminDownloadAddress(db, kinds, id, version);
	if (!address) error(404, 'Not found');
	const [d] = await db
		.select({ kind: document.kind })
		.from(document)
		.where(eq(document.id, id))
		.limit(1);
	if (d) await auditDownload(db, { memberId: a.memberId, ip: ipOf(event) }, d.kind, id, version);
	redirect(302, address);
};
