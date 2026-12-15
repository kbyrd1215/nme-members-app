import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';

// "My race history": the completed list filtered to the signed-in member.
export const load: PageServerLoad = ({ locals }) => {
	requireSection(locals, 'races');
	redirect(303, '/races?view=completed&member=me');
};
