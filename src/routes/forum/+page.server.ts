import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { forumViewer, visibleCategories } from '#lib/server/forum/visible.js';

export const load: PageServerLoad = async ({ locals }) => {
	const a = requireSection(locals, 'forum');
	return { categories: await visibleCategories(getDb(), forumViewer(a)) };
};
