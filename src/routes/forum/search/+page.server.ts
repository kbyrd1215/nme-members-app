import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { cleanSearch, pageNumber } from '#lib/server/forum/rules.js';
import { forumViewer, searchForum } from '#lib/server/forum/visible.js';

// Only the categories this member may see are searched (see searchForum). Searching reads; nothing is written or audited.
export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSection(locals, 'forum');
	const q = cleanSearch(url.searchParams.get('q') ?? '');
	if (!q) return { q: '', searched: false, hits: [], total: 0, pages: 1, page: 1 };
	const r = await searchForum(getDb(), forumViewer(a), q, pageNumber(url.searchParams.get('page')));
	return { q, searched: true, ...r };
};
