// Source of truth for the seed rows. Plain data, no imports, so it is easy to test.

export const CLASSIFICATIONS = [
	{ key: 'general_member', name: 'General Member', requires2fa: false, sortOrder: 1 },
	{ key: 'board_member', name: 'Board Member', requires2fa: true, sortOrder: 2 }
] as const;

export const ROLES = [
	{
		key: 'system_administrator',
		name: 'System Administrator',
		requires2fa: true,
		description: 'Full control of the application.'
	},
	{
		key: 'user_administrator',
		name: 'User Administrator',
		requires2fa: true,
		description: 'Creates and manages member accounts.'
	},
	{
		key: 'event_manager',
		name: 'Event Manager',
		requires2fa: false,
		description: 'Manages events (permissions arrive in Phase 5).'
	},
	{
		key: 'content_editor',
		name: 'Content Editor',
		requires2fa: false,
		description: 'Manages news and pages (Phase 9).'
	},
	{
		key: 'treasurer',
		name: 'Treasurer',
		requires2fa: false,
		description: 'Manages financial records (later phase).'
	},
	{
		key: 'forum_moderator',
		name: 'Forum Moderator',
		requires2fa: false,
		description: 'Moderates the forum (Phase 8).'
	}
] as const;

export const PERMISSIONS = [
	{ key: 'member.view_admin', description: 'Open the member administration screens' },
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
	{ key: 'audit.view', description: 'View the audit log' }
] as const;

const MEMBER_PERMISSIONS = PERMISSIONS.filter((p) => p.key.startsWith('member.')).map((p) => p.key);

/** User Administrator gets all member.* permissions; System Administrator gets everything. */
export const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
	system_administrator: PERMISSIONS.map((p) => p.key),
	user_administrator: MEMBER_PERMISSIONS
};
