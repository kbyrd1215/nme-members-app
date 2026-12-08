import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';

export const load: PageServerLoad = ({ locals }) => {
	requirePermission(locals, 'member.view_admin');
	redirect(303, '/admin/members');
};
