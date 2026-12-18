import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { contentViewer, getPublished } from '#lib/server/content/visible.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'news_blog');
	// A draft, an unpublished article and a missing one all answer the same way.
	const article = await getPublished(getDb(), contentViewer(a), params.id);
	if (!article) error(404, 'Article not found');
	return { article };
};
