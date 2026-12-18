import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import {
	authorChoices,
	listArticlesAdmin,
	type AdminFilters
} from '#lib/server/content/service.js';
import { isKind } from '#lib/server/content/rules.js';
import { pageNumber } from '#lib/server/forum/rules.js';

const NOTICES: Record<string, string> = { deleted: 'Article deleted.' };

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'content.manage');
	const p = url.searchParams;
	const kindRaw = p.get('kind') ?? '';
	const stateRaw = p.get('state') ?? '';
	const state: AdminFilters['state'] =
		stateRaw === 'draft' ? 'draft' : stateRaw === 'published' ? 'published' : '';
	const filters = {
		q: (p.get('q') ?? '').trim().slice(0, 100),
		kind: isKind(kindRaw) ? kindRaw : ('' as const),
		state,
		authorId: p.get('author') ?? '',
		page: pageNumber(p.get('page'))
	};
	const db = getDb();
	const [list, authors] = await Promise.all([listArticlesAdmin(db, filters), authorChoices(db)]);
	const key = p.get('notice');
	return { filters, ...list, authors, notice: key ? (NOTICES[key] ?? null) : null };
};
