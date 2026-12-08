import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { listAudit } from '#lib/server/access/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'audit.view');
	const q = url.searchParams;
	const filter = {
		action: q.get('action') ?? '',
		actor: q.get('actor') ?? '',
		target: q.get('target') ?? '',
		from: q.get('from') ?? '',
		to: q.get('to') ?? '',
		page: Number(q.get('page') ?? '1') || 1
	};
	const r = await listAudit(getDb(), filter);
	return {
		filter,
		page: r.page,
		pages: r.pages,
		total: r.total,
		rows: r.rows.map((x) => ({
			id: x.id,
			at: x.at.toISOString(),
			action: x.action,
			actor: x.actorFirst
				? `${x.actorFirst} ${x.actorLast}`
				: x.actorId
					? 'Unknown member'
					: 'System',
			actorId: x.actorId,
			target: x.targetType ? `${x.targetType} ${x.targetId ?? ''}`.trim() : '',
			targetId: x.targetId,
			detail: JSON.stringify(x.detail, null, 1)
		}))
	};
};
