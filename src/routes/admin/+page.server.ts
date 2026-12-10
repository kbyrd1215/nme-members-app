import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { ADMIN_AREA_PERMISSIONS, adminLanding } from '#lib/server/authz/admin-area.js';
import { requireAnyPermission } from '#lib/server/authz/guard.js';

export const load: PageServerLoad = ({ locals }) => {
	const a = requireAnyPermission(locals, ADMIN_AREA_PERMISSIONS);
	redirect(303, adminLanding(a.permissions));
};
