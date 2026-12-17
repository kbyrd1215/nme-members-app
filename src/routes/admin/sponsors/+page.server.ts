import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { isUuid } from '#lib/server/sponsors/rules.js';
import { listSponsorsAdmin, moveSponsor } from '#lib/server/sponsors/service.js';

const NOTICES: Record<string, string> = { created: 'Sponsor added.', deleted: 'Sponsor deleted.' };

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, 'sponsor.manage');
	const q = (url.searchParams.get('q') ?? '').slice(0, 100);
	const key = url.searchParams.get('notice');
	return {
		q,
		sponsors: await listSponsorsAdmin(getDb(), q),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

export const actions = {
	move: guard('sponsor.manage', async (event, auth) => {
		const f = await event.request.formData();
		const id = formString(f, 'id');
		const direction = formString(f, 'direction');
		if (!isUuid(id) || (direction !== 'up' && direction !== 'down'))
			return fail(400, { message: 'That move was not understood.' });
		try {
			await moveSponsor(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, direction);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/admin/sponsors');
	})
} satisfies Actions;
