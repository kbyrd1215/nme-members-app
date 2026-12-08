import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { parseDirectoryQuery } from '#lib/server/profiles/directory-rules.js';
import { listDirectory, listDirectoryClassifications } from '#lib/server/profiles/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSection(locals, 'directory');
	const q = parseDirectoryQuery({
		q: url.searchParams.get('q'),
		classification: url.searchParams.get('classification'),
		page: url.searchParams.get('page')
	});
	const db = getDb();
	const [result, classifications] = await Promise.all([
		listDirectory(db, { memberId: a.memberId }, q),
		listDirectoryClassifications(db)
	]);
	return {
		query: { q: q.q, classification: q.classification, tooShort: q.tooShort },
		classifications,
		...result
	};
};
