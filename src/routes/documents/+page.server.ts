import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import {
	docViewer,
	getVisibleBylaws,
	listVisibleDocuments
} from '#lib/server/documents/visible.js';

const RECENT = 5;
const GENERAL_LIMIT = 100;

// Club Documents (REQ-DOC). The member needs the Club Documents section. Minutes and financial statements are
// shown here only when the member also holds those sections, and only as the most recent few with a link to the full page.
export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSection(locals, 'club_documents');
	const viewer = docViewer(a);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const db = getDb();
	const [bylaws, general, minutes, financial] = await Promise.all([
		getVisibleBylaws(db, viewer),
		listVisibleDocuments(db, viewer, ['general'], { q, limit: GENERAL_LIMIT }),
		listVisibleDocuments(db, viewer, ['minutes'], { limit: RECENT }),
		listVisibleDocuments(db, viewer, ['financial'], { limit: RECENT })
	]);
	return {
		q,
		bylaws,
		general: general.rows,
		generalTotal: general.total,
		generalLimit: GENERAL_LIMIT,
		showMinutes: viewer.sections.has('board_minutes'),
		minutes: minutes.rows,
		showFinancial: viewer.sections.has('financial_statements'),
		financial: financial.rows
	};
};
