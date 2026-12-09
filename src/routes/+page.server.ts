import type { PageServerLoad } from './$types';

// Temporary landing page for Phase 1. The real dashboard arrives in Phase 4.
export const load: PageServerLoad = ({ locals }) => ({
	firstName: locals.auth?.firstName ?? '',
	canAdmin: Boolean(
		locals.auth &&
		(locals.auth.permissions.has('member.view_admin') ||
			locals.auth.permissions.has('notification.send'))
	)
});
