import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DomainError } from '#lib/server/members/errors.js';
import { acceptInvitation, lookupInvitation } from '#lib/server/members/service.js';

export const load: PageServerLoad = async ({ params }) => {
	const inv = await lookupInvitation(getDb(), params.token);
	// One message for unknown, used, expired and replaced links, so the page reveals nothing.
	return inv ? { valid: true as const, firstName: inv.firstName } : { valid: false as const };
};

const schema = z.object({ password: z.string().max(256), confirm: z.string().max(256) });

export const actions: Actions = {
	default: async (event) => {
		const parsed = schema.safeParse(Object.fromEntries(await event.request.formData()));
		if (!parsed.success) return fail(400, { message: 'Enter and confirm your new password.' });
		if (parsed.data.password !== parsed.data.confirm)
			return fail(400, { message: 'The two passwords do not match.' });
		try {
			await acceptInvitation(getDb(), event.params.token, parsed.data.password, ipOf(event));
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/login?notice=welcome-done');
	}
};
