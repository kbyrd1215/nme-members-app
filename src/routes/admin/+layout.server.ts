import type { LayoutServerLoad } from './$types';
import { requireAnyPermission } from '#lib/server/authz/guard.js';

// The administration area opens for anyone who holds an administration permission. Every page and action then
// checks its own permission, so opening the area grants nothing by itself.
export const load: LayoutServerLoad = ({ locals }) => {
	const a = requireAnyPermission(locals, ['member.view_admin', 'notification.send']);
	return {
		nav: {
			members: a.permissions.has('member.view_admin'),
			configure: a.permissions.has('access.configure'),
			audit: a.permissions.has('audit.view'),
			notifications: a.permissions.has('notification.send')
		}
	};
};
