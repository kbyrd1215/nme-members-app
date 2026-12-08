import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import type { AuthContext } from '#lib/server/auth/session.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import * as access from '#lib/server/access/service.js';
import { groupPermissions } from '#lib/server/access/groups.js';
import { isLockedRole, isTwoFactorLocked } from '#lib/server/access/policy.js';

const NOTICES: Record<string, string> = {
	created: 'Role created. Choose its permissions below.',
	saved: 'Saved.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requirePermission(locals, 'access.configure');
	const db = getDb();
	const r = await access.getRole(db, params.id);
	if (!r) error(404, 'Role not found');
	const key = url.searchParams.get('notice');
	return {
		role: { ...r, locked: isLockedRole(r.key), twoFactorLocked: isTwoFactorLocked(r.key) },
		groups: groupPermissions(await access.listPermissionCatalogue(db), a.permissions),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;
const actor = (event: Ev, a: AuthContext) => ({
	memberId: a.memberId,
	ip: ipOf(event),
	permissions: a.permissions,
	sections: a.sections
});

async function run(fn: () => Promise<unknown>, id: string) {
	try {
		await fn();
	} catch (e) {
		if (e instanceof DomainError) return fail(400, { message: e.message });
		throw e;
	}
	redirect(303, `/admin/roles/${id}?notice=saved`);
}

export const actions = {
	details: guard('access.configure', async (event: Ev, auth) => {
		const f = await event.request.formData();
		return run(
			() =>
				access.updateRole(getDb(), actor(event, auth), event.params.id, {
					name: formString(f, 'name'),
					description: formString(f, 'description'),
					requires2fa: f.get('requires2fa') === 'on'
				}),
			event.params.id
		);
	}),

	permissions: guard('access.configure', async (event: Ev, auth) => {
		const f = await event.request.formData();
		const keys = f.getAll('permissions').filter((v): v is string => typeof v === 'string');
		return run(
			() => access.setRolePermissions(getDb(), actor(event, auth), event.params.id, keys),
			event.params.id
		);
	})
} satisfies Actions;
