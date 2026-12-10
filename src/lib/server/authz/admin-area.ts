/** Holding any one of these opens the administration area. Every page and action there still checks its own permission. */
export const ADMIN_AREA_PERMISSIONS = [
	'member.view_admin',
	'notification.send',
	'quote.manage'
] as const;

/** Where /admin sends a person: the first screen they may use. */
export function adminLanding(
	permissions: ReadonlySet<string>
): '/admin/members' | '/admin/notifications' | '/admin/quotes' {
	if (permissions.has('member.view_admin')) return '/admin/members';
	if (permissions.has('notification.send')) return '/admin/notifications';
	return '/admin/quotes';
}
