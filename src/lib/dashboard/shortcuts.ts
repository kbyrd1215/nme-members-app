// Which shortcuts the dashboard shows. Pure. A shortcut is a convenience only: hiding or showing a link never decides access
// (the hook and each page still check). Only pages that exist today are listed; later phases add their entries here.
export type ShortcutHref =
	| '/profile'
	| '/notifications'
	| '/account/security'
	| '/calendar'
	| '/races'
	| '/races/history'
	| '/forum'
	| '/news'
	| '/sponsors'
	| '/documents'
	| '/board/minutes'
	| '/board/financial-statements'
	| '/directory'
	| '/admin/members'
	| '/admin/notifications'
	| '/admin/quotes'
	| '/admin/events'
	| '/admin/documents'
	| '/admin/content'
	| '/admin/sponsors'
	| '/admin/classifications'
	| '/admin/audit';

export type Shortcut = { label: string; href: ShortcutHref };
export type Access = { sections: ReadonlySet<string>; permissions: ReadonlySet<string> };

type Entry = Shortcut & {
	needs: { section?: string; permission?: string; anyPermission?: readonly string[] } | null;
};

const ENTRIES: readonly Entry[] = [
	{ label: 'My profile', href: '/profile', needs: null },
	{ label: 'Notifications', href: '/notifications', needs: null },
	{ label: 'Account security', href: '/account/security', needs: null },
	{ label: 'Calendar', href: '/calendar', needs: { section: 'calendar' } },
	{ label: 'Races', href: '/races', needs: { section: 'races' } },
	{ label: 'My race history', href: '/races/history', needs: { section: 'races' } },
	{ label: 'Forum', href: '/forum', needs: { section: 'forum' } },
	{ label: 'News and Blog', href: '/news', needs: { section: 'news_blog' } },
	{ label: 'Club sponsors', href: '/sponsors', needs: { section: 'sponsors' } },
	{ label: 'Club documents', href: '/documents', needs: { section: 'club_documents' } },
	{ label: 'Board meeting minutes', href: '/board/minutes', needs: { section: 'board_minutes' } },
	{
		label: 'Financial statements',
		href: '/board/financial-statements',
		needs: { section: 'financial_statements' }
	},
	{ label: 'Member directory', href: '/directory', needs: { section: 'directory' } },
	{
		label: 'Members (administration)',
		href: '/admin/members',
		needs: { permission: 'member.view_admin' }
	},
	{
		label: 'Send a notification',
		href: '/admin/notifications',
		needs: { permission: 'notification.send' }
	},
	{ label: 'Manage quotes', href: '/admin/quotes', needs: { permission: 'quote.manage' } },
	{ label: 'Event administration', href: '/admin/events', needs: { permission: 'event.manage' } },
	{
		label: 'Document administration',
		href: '/admin/documents',
		needs: { anyPermission: ['document.manage', 'minutes.manage', 'financial.manage'] }
	},
	{
		label: 'News and Blog (administration)',
		href: '/admin/content',
		needs: { permission: 'content.manage' }
	},
	{
		label: 'Sponsor administration',
		href: '/admin/sponsors',
		needs: { permission: 'sponsor.manage' }
	},
	{
		label: 'Access settings',
		href: '/admin/classifications',
		needs: { permission: 'access.configure' }
	},
	{ label: 'Audit log', href: '/admin/audit', needs: { permission: 'audit.view' } }
];

export function shortcutsFor(access: Access): Shortcut[] {
	return ENTRIES.filter((e) => {
		if (!e.needs) return true;
		if (e.needs.section) return access.sections.has(e.needs.section);
		if (e.needs.anyPermission) return e.needs.anyPermission.some((k) => access.permissions.has(k));
		return e.needs.permission ? access.permissions.has(e.needs.permission) : false;
	}).map(({ label, href }) => ({ label, href }));
}
