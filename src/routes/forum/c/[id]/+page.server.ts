import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { pageNumber } from '#lib/server/forum/rules.js';
import { forumViewer, listTopics } from '#lib/server/forum/visible.js';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireSection(locals, 'forum');
	// A category the member may not see answers exactly like one that does not exist.
	const r = await listTopics(
		getDb(),
		forumViewer(a),
		params.id,
		pageNumber(url.searchParams.get('page'))
	);
	if (!r) error(404, 'Category not found');
	const notice = url.searchParams.get('notice');
	return {
		category: { id: r.category.id, name: r.category.name, description: r.category.description },
		canStart: r.category.canStart,
		canModerate: r.category.canModerate,
		topics: r.topics,
		total: r.total,
		pages: r.pages,
		page: r.page,
		notice: notice === 'deleted' ? 'Your discussion was deleted.' : null
	};
};
