import type { PageServerLoad } from './$types';
import { requireAnyPermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { optionalDate, parsePage } from '#lib/server/events/rules.js';
import { DOCUMENT_PERMISSIONS } from '#lib/server/documents/permissions.js';
import { parseKindFilter, parseStatusFilter } from '#lib/server/documents/rules.js';
import { listDocumentsAdmin, manageableKinds, storageUsed } from '#lib/server/documents/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireAnyPermission(locals, DOCUMENT_PERMISSIONS);
	const kinds = manageableKinds(a.permissions);
	const filters = {
		q: (url.searchParams.get('q') ?? '').slice(0, 100),
		kind: parseKindFilter(url.searchParams.get('kind')),
		status: parseStatusFilter(url.searchParams.get('status')),
		from: optionalDate(url.searchParams.get('from')),
		to: optionalDate(url.searchParams.get('to')),
		page: parsePage(url.searchParams.get('page'))
	};
	const db = getDb();
	const [list, used] = await Promise.all([listDocumentsAdmin(db, kinds, filters), storageUsed(db)]);
	return {
		filters,
		kinds,
		rows: list.rows.map((r) => ({
			...r,
			version: Number(r.version ?? 0),
			size: Number(r.size ?? 0)
		})),
		total: list.total,
		page: list.page,
		pages: list.pages,
		used,
		notice: url.searchParams.get('notice') === 'deleted' ? 'Document deleted.' : null
	};
};
