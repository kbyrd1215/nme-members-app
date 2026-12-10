import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSignedIn } from '#lib/server/authz/guard.js';
import { shortcutsFor } from '#lib/dashboard/shortcuts.js';
import { getDb } from '#lib/server/db/client.js';
import { dismissSetupPrompt, showSetupPrompt } from '#lib/server/dashboard/service.js';
import { listForMember, unreadCount } from '#lib/server/notifications/service.js';
import { randomActiveQuote } from '#lib/server/quotes/service.js';

// The member dashboard (REQ-DASH-001 to 006). Everything here is the signed-in member's own data or content every member may see.
export const load: PageServerLoad = async ({ locals }) => {
	const a = requireSignedIn(locals);
	const db = getDb();
	const viewer = { memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') };
	const [inbox, unread, quote, setup] = await Promise.all([
		listForMember(db, viewer, { filter: 'all', page: 1, pageSize: 2 }),
		unreadCount(db, a.memberId),
		randomActiveQuote(db),
		showSetupPrompt(db, a.memberId)
	]);
	return {
		firstName: a.firstName,
		unread,
		latest: inbox.items.map((i) => ({
			id: i.id,
			title: i.title,
			body: i.body,
			sender: i.sender,
			read: i.read,
			createdAt: i.createdAt.toISOString()
		})),
		quote,
		showSetup: setup,
		shortcuts: shortcutsFor({ sections: a.sections, permissions: a.permissions })
	};
};

export const actions = {
	dismissSetup: async ({ locals }) => {
		const a = requireSignedIn(locals);
		await dismissSetupPrompt(getDb(), a.memberId);
		redirect(303, '/');
	}
} satisfies Actions;
