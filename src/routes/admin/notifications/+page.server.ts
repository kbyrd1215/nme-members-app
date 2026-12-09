import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { parsePage } from '#lib/server/notifications/rules.js';
import { listSent } from '#lib/server/notifications/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requirePermission(locals, 'notification.send');
	const r = await listSent(
		getDb(),
		{ memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') },
		parsePage(url.searchParams.get('page'))
	);
	return {
		page: r.page,
		pages: r.pages,
		total: r.total,
		rows: r.rows.map((x) => ({
			id: x.id,
			title: x.title,
			audienceSummary: x.audienceSummary,
			sender: x.sender,
			createdAt: x.createdAt.toISOString(),
			status: x.withdrawnAt ? 'Withdrawn' : x.editedAt ? 'Edited' : 'Sent',
			recipients: x.recipients,
			read: x.read
		}))
	};
};
