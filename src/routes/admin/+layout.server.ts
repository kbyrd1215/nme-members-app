import type { LayoutServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';

// Every admin screen needs at least this permission. Each action and page adds its own check on top.
export const load: LayoutServerLoad = ({ locals }) => {
	const a = requirePermission(locals, 'member.view_admin');
	return {
		nav: {
			configure: a.permissions.has('access.configure'),
			audit: a.permissions.has('audit.view')
		}
	};
};
