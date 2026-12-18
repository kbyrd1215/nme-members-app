import type { LayoutServerLoad } from './$types';
import { ADMIN_AREA_PERMISSIONS } from '#lib/server/authz/admin-area.js';
import { requireAnyPermission } from '#lib/server/authz/guard.js';

// The administration area opens for anyone who holds an administration permission. Every page and action then
// checks its own permission, so opening the area grants nothing by itself.
export const load: LayoutServerLoad = ({ locals }) => {
	const a = requireAnyPermission(locals, ADMIN_AREA_PERMISSIONS);
	return {
		nav: {
			members: a.permissions.has('member.view_admin'),
			configure: a.permissions.has('access.configure'),
			audit: a.permissions.has('audit.view'),
			notifications: a.permissions.has('notification.send'),
			quotes: a.permissions.has('quote.manage'),
			events: a.permissions.has('event.manage'),
			eventTypes: a.permissions.has('event.manage_types'),
			raceTypes: a.permissions.has('race.manage_types'),
			forum: a.permissions.has('forum.manage_categories'),
			content: a.permissions.has('content.manage'),
			sponsors: a.permissions.has('sponsor.manage'),
			documents: ['document.manage', 'minutes.manage', 'financial.manage'].some((k) =>
				a.permissions.has(k)
			)
		}
	};
};
