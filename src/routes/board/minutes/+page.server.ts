import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { docViewer, listVisibleDocuments } from '#lib/server/documents/visible.js';

// Board meeting minutes (REQ-DOC). Needs the board_minutes section; documents come only from the shared visibility query.
export const load: PageServerLoad = async ({ locals }) => {
	const a = requireSection(locals, 'board_minutes');
	const { rows } = await listVisibleDocuments(getDb(), docViewer(a), ['minutes'], { limit: 1000 });
	return { documents: rows };
};
