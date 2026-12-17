import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { listVisibleSponsors } from '#lib/server/sponsors/visible.js';

export const load: PageServerLoad = async ({ locals }) => {
	requireSection(locals, 'sponsors');
	return { sponsors: await listVisibleSponsors(getDb()) };
};
