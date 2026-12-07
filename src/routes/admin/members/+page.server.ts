import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { displayName } from '#lib/server/members/display.js';
import { listMembers } from '#lib/server/members/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requirePermission(locals, 'member.view_admin');
	const status = url.searchParams.get('status') ?? '';
	const q = url.searchParams.get('q') ?? '';
	const rows = await listMembers(getDb(), { status, q });
	return {
		status,
		q,
		canCreate: a.permissions.has('member.create'),
		// Administrators always see the real name; anonymized members are marked.
		members: rows.map((r) => ({
			id: r.id,
			name: displayName(r, { memberId: a.memberId, isAdmin: true }),
			anonymous: r.anonymizedAt !== null,
			email: r.email,
			classification: r.classification,
			status: r.status,
			roles: r.roles
		}))
	};
};
