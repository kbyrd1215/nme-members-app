import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { docViewer, listVisibleDocuments } from '#lib/server/documents/visible.js';

// Financial statements (REQ-DOC). Needs the financial_statements section; documents come only from the shared visibility query.
export const load: PageServerLoad = async ({ locals }) => {
	const a = requireSection(locals, 'financial_statements');
	const { rows } = await listVisibleDocuments(getDb(), docViewer(a), ['financial'], {
		limit: 1000
	});
	return { documents: rows };
};
