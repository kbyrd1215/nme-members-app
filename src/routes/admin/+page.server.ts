import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireAnyPermission } from '#lib/server/authz/guard.js';

export const load: PageServerLoad = ({ locals }) => {
	const a = requireAnyPermission(locals, ['member.view_admin', 'notification.send']);
	redirect(303, a.permissions.has('member.view_admin') ? '/admin/members' : '/admin/notifications');
};
