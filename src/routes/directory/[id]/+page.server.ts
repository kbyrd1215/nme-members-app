import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { getMemberCard } from '#lib/server/profiles/service.js';
import { isUuid } from '#lib/server/profiles/validation.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const a = requireSection(locals, 'directory');
	// The same 404 for a malformed address, a member who does not exist, and one who may not be shown (deactivated, anonymized):
	// the page must not reveal which.
	if (!isUuid(params.id)) error(404, 'Member not found');
	const card = await getMemberCard(getDb(), { memberId: a.memberId }, params.id);
	if (!card) error(404, 'Member not found');
	return { card };
};
