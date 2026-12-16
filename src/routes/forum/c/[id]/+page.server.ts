import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { getVisibleCategory } from '#lib/server/forum/visible.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'forum');
	// A category the member may not see answers exactly like one that does not exist.
	const c = await getVisibleCategory(getDb(), { memberId: a.memberId }, params.id);
	if (!c) error(404, 'Category not found');
	return { category: { id: c.id, name: c.name, description: c.description } };
};
