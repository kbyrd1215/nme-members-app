import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { docViewer, visibleDownload } from '#lib/server/documents/visible.js';

/**
 * Member download of the bylaws and general documents. Checks the Club Documents section itself, then asks the shared
 * visibility query (published; classification limits for general documents); anything else is "not found".
 * The answer is a 60-second signed address for the current version; ?view=1 opens a PDF in the browser.
 */
export const GET: RequestHandler = async (event) => {
	const a = requireSection(event.locals, 'club_documents');
	const r = await visibleDownload(
		getDb(),
		docViewer(a),
		['bylaws', 'general'],
		event.params.id,
		event.url.searchParams.get('view') === '1'
	);
	if (!r) error(404, 'Not found');
	return new Response(null, {
		status: 302,
		headers: { location: r.address, 'cache-control': 'no-store' }
	});
};
