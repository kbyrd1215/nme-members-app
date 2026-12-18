import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { contentViewer, listPublished } from '#lib/server/content/visible.js';
import { pageNumber } from '#lib/server/forum/rules.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSection(locals, 'news_blog');
	return listPublished(getDb(), contentViewer(a), 'news', pageNumber(url.searchParams.get('page')));
};
