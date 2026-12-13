import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { auditDownload } from '#lib/server/documents/service.js';
import { docViewer, visibleDownload } from '#lib/server/documents/visible.js';

/**
 * Member download (financial). Checks the financial_statements section itself, then asks the shared visibility query; anything the member may not see is
 * "not found". The answer is a 60-second signed address for the current version; ?view=1 opens a PDF in the browser.
 */
export const GET: RequestHandler = async (event) => {
	const a = requireSection(event.locals, 'financial_statements');
	const db = getDb();
	const r = await visibleDownload(
		db,
		docViewer(a),
		['financial'],
		event.params.id,
		event.url.searchParams.get('view') === '1'
	);
	if (!r) error(404, 'Not found');
	await auditDownload(
		db,
		{ memberId: a.memberId, ip: ipOf(event) },
		r.kind,
		event.params.id,
		r.version
	);
	return new Response(null, {
		status: 302,
		headers: { location: r.address, 'cache-control': 'no-store' }
	});
};
