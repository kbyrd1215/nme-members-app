import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { readSponsorForm } from '#lib/server/sponsors/forms.js';
import { validateSponsor } from '#lib/server/sponsors/rules.js';
import { createSponsor } from '#lib/server/sponsors/service.js';

export const load: PageServerLoad = ({ locals }) => {
	requirePermission(locals, 'sponsor.manage');
	return {};
};

export const actions = {
	create: guard('sponsor.manage', async (event, auth) => {
		const values = readSponsorForm(await event.request.formData());
		const v = validateSponsor(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		let id: string;
		try {
			id = await createSponsor(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		// The logo is added on the next page, once the sponsor exists.
		redirect(303, `/admin/sponsors/${id}?notice=created`);
	})
} satisfies Actions;
