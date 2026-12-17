import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { getVisibleSponsor } from '#lib/server/sponsors/visible.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireSection(locals, 'sponsors');
	// A hidden sponsor answers exactly like one that does not exist.
	const s = await getVisibleSponsor(getDb(), params.id);
	if (!s) error(404, 'Sponsor not found');
	return { s };
};
