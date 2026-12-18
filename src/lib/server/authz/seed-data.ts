// Source of truth for the seed rows. Plain data, no imports, so it is easy to test.

export const CLASSIFICATIONS = [
	{
		key: 'general_member',
		name: 'General Member',
		description: 'A member of the club.',
		requires2fa: false,
		sortOrder: 1,
		isSystem: true
	},
	{
		key: 'board_member',
		name: 'Board Member',
		description:
			'A current member of the board. Opens the board pages; grants no editing rights by itself.',
		requires2fa: true,
		sortOrder: 2,
		isSystem: true
	}
] as const;

export const ROLES = [
	{
		key: 'system_administrator',
		name: 'System Administrator',
		requires2fa: true,
		isSystem: true,
		description: 'Full control of the application.'
	},
	{
		key: 'user_administrator',
		name: 'User Administrator',
		requires2fa: true,
		isSystem: true,
		description: 'Creates and manages member accounts.'
	},
	{
		key: 'event_manager',
		name: 'Event Manager',
		requires2fa: false,
		isSystem: true,
		description: 'Creates and manages calendar events and event types.'
	},
	{
		key: 'content_editor',
		name: 'Content Editor',
		requires2fa: false,
		isSystem: true,
		description: 'Manages news and pages (Phase 9).'
	},
	{
		key: 'treasurer',
		name: 'Treasurer',
		requires2fa: false,
		isSystem: true,
		description: 'Uploads and manages financial statements.'
	},
	{
		key: 'board_secretary',
		name: 'Board Secretary',
		requires2fa: false,
		isSystem: true,
		description: 'Uploads and manages board meeting minutes.'
	},
	{
		key: 'forum_moderator',
		name: 'Forum Moderator',
		requires2fa: false,
		isSystem: true,
		description: 'Moderates the forum (Phase 8).'
	}
] as const;

export const PERMISSIONS = [
	{ key: 'member.view_admin', description: 'Open the administration area and the member screens' },
	{ key: 'member.create', description: 'Create a member account and send the invitation' },
	{ key: 'member.edit', description: 'Edit a member name' },
	{ key: 'member.deactivate', description: 'Deactivate a member account' },
	{ key: 'member.reactivate', description: 'Reactivate a deactivated member' },
	{ key: 'member.delete', description: 'Delete a member who has no history' },
	{ key: 'member.assign_classification', description: 'Change a member classification' },
	{
		key: 'member.assign_role',
		description: 'Grant or remove roles (only roles whose permissions you hold)'
	},
	{ key: 'member.resend_invite', description: 'Send a new invitation link' },
	{ key: 'member.reset_2fa', description: 'Reset a member two-factor setup' },
	{ key: 'member.anonymize', description: 'Show a member as anonymous, or reverse that' },
	{
		key: 'member.grant_exception',
		description: 'Give one member access to one section, with a reason'
	},
	{
		key: 'member.view_private_contact',
		description:
			'See a member’s private phone, address, social links and contact opt-ins on the admin member screen'
	},
	{
		key: 'access.configure',
		description: 'Manage classifications, roles and which sections each classification may open'
	},
	{ key: 'audit.view', description: 'View the audit log' },
	{
		key: 'notification.send',
		description: 'Send, edit and withdraw notifications, and see how many recipients have read them'
	},
	{
		key: 'quote.manage',
		description: 'Add, edit, activate, deactivate and delete the dashboard quotes'
	},
	{
		key: 'event.manage',
		description:
			'Create and edit events, publish and unpublish them, see drafts and every RSVP name'
	},
	{ key: 'event.delete', description: 'Delete events' },
	{
		key: 'event.manage_types',
		description:
			'Add, edit, retire and restore event types, and choose which classifications see each type'
	},
	{
		key: 'race.manage',
		description:
			'Edit or delete any race, add, edit and remove any member’s race entry, and remove any race photograph'
	},
	{
		key: 'content.manage',
		description:
			'Create, edit, preview, publish, unpublish and delete News and Blog articles, and set their photographs'
	},
	{
		key: 'sponsor.manage',
		description: 'Add, edit, reorder, hide, show and delete sponsors, and set their logos'
	},
	{ key: 'race.manage_types', description: 'Add, edit, retire and restore race types' },
	{
		key: 'forum.manage_categories',
		description:
			'Create, edit, reorder, retire and restore forum categories, and set who may view, start discussions in and moderate each one'
	},
	{
		key: 'document.manage',
		description: 'Upload, replace, edit, publish and delete the bylaws and general club documents'
	},
	{
		key: 'minutes.manage',
		description: 'Upload, replace, edit, publish and delete board meeting minutes'
	},
	{
		key: 'financial.manage',
		description: 'Upload, replace, edit, publish and delete financial statements'
	}
] as const;

/** Names for the groups shown on the role screen (the part of the key before the dot). */
export const PERMISSION_GROUPS: Record<string, string> = {
	member: 'Members',
	access: 'Access',
	audit: 'Audit'
};

/** Application sections, from the approved navigation (UI Specification 2.2). Order is the display order. */
export const SECTIONS = [
	{ key: 'calendar', name: 'Calendar & Events', sortOrder: 1 },
	{ key: 'directory', name: 'Member Directory', sortOrder: 2 },
	{ key: 'races', name: 'Races & Event History', sortOrder: 3 },
	{ key: 'sponsors', name: 'Club Sponsors', sortOrder: 4 },
	{ key: 'forum', name: 'Discussion Forum', sortOrder: 5 },
	{ key: 'news_blog', name: 'News & Blog', sortOrder: 6 },
	{ key: 'club_documents', name: 'Club Documents', sortOrder: 7 },
	{ key: 'board_minutes', name: 'Board Meeting Minutes', sortOrder: 8 },
	{ key: 'financial_statements', name: 'Financial Statements', sortOrder: 9 }
] as const;

const BOARD_ONLY = ['board_minutes', 'financial_statements'];

/** Defaults applied once, when a section is first created: General Member gets everything except the board pages (BR-019, BR-020). */
export const DEFAULT_CLASSIFICATION_SECTIONS: Record<string, readonly string[]> = {
	general_member: SECTIONS.map((s) => s.key).filter((k) => !BOARD_ONLY.includes(k)),
	board_member: SECTIONS.map((s) => s.key)
};

/**
 * Defaults applied once, when a permission is first created. The System Administrator role always holds every
 * permission (it is locked); the others get these defaults and administrators may change them afterwards.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, readonly string[]> = {
	user_administrator: [
		...PERMISSIONS.filter((p) => p.key.startsWith('member.')).map((p) => p.key),
		'notification.send'
	],
	content_editor: [
		'notification.send',
		'quote.manage',
		'document.manage',
		'sponsor.manage',
		'content.manage'
	],
	treasurer: ['financial.manage'],
	board_secretary: ['minutes.manage'],
	event_manager: [
		'event.manage',
		'event.delete',
		'event.manage_types',
		'race.manage',
		'race.manage_types'
	]
};

export const LOCKED_ROLE_KEY = 'system_administrator';
/** Roles whose requires-2FA flag is locked on (decision D-02). */
export const TWO_FACTOR_LOCKED_ROLE_KEYS: readonly string[] = [
	'system_administrator',
	'user_administrator'
];
