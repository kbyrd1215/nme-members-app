import type { LayoutServerLoad } from './$types';
import { ADMIN_AREA_PERMISSIONS } from '#lib/server/authz/admin-area.js';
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
			canAdmin: ADMIN_AREA_PERMISSIONS.some((k) => a.permissions.has(k)),
			canDirectory: a.sections.has('directory'),
			unread
		}
	};
};
