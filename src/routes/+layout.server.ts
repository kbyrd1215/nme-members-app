import type { LayoutServerLoad } from './$types';
import { getDb } from '#lib/server/db/client.js';
import { realName } from '#lib/server/members/display.js';
import { unreadCount } from '#lib/server/notifications/service.js';

export const load: LayoutServerLoad = async ({ locals }) => {
	const a = locals.auth;
	if (!a) return { me: null };
	// One indexed count per page for the header indicator (P4-09). On their own screens a member always sees their real name (S-03).
	const unread = await unreadCount(getDb(), a.memberId);
	return {
		me: {
			name: realName(a),
			canAdmin: a.permissions.has('member.view_admin') || a.permissions.has('notification.send'),
			canDirectory: a.sections.has('directory'),
			unread
		}
	};
};
