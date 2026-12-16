import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { listCategoriesAdmin } from '#lib/server/forum/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'forum.manage_categories');
	const n = url.searchParams.get('notice');
	return {
		categories: await listCategoriesAdmin(getDb()),
		notice: n === 'created' ? 'Category added.' : null
	};
};
