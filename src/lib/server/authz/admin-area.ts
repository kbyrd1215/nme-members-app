/** Holding any one of these opens the administration area. Every page and action there still checks its own permission. */
export const ADMIN_AREA_PERMISSIONS = [
	'member.view_admin',
	'notification.send',
	'quote.manage',
	'event.manage',
	'event.manage_types',
	'race.manage_types',
	'forum.manage_categories',
	'content.manage',
	'sponsor.manage',
	'document.manage',
	'minutes.manage',
	'financial.manage'
] as const;

export type AdminLanding =
	| '/admin/members'
	| '/admin/notifications'
	| '/admin/quotes'
	| '/admin/events'
	| '/admin/event-types'
	| '/admin/race-types'
	| '/admin/forum'
	| '/admin/content'
	| '/admin/sponsors'
	| '/admin/documents';

/** Where /admin sends a person: the first screen they may use. */
export function adminLanding(permissions: ReadonlySet<string>): AdminLanding {
	if (permissions.has('member.view_admin')) return '/admin/members';
	if (permissions.has('notification.send')) return '/admin/notifications';
	if (permissions.has('quote.manage')) return '/admin/quotes';
	if (permissions.has('event.manage')) return '/admin/events';
	if (permissions.has('event.manage_types')) return '/admin/event-types';
	if (permissions.has('race.manage_types')) return '/admin/race-types';
	if (permissions.has('forum.manage_categories')) return '/admin/forum';
	if (permissions.has('content.manage')) return '/admin/content';
	if (permissions.has('sponsor.manage')) return '/admin/sponsors';
	return '/admin/documents';
}
