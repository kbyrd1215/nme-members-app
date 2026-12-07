import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';
import { authErrorCode } from '#lib/server/auth/errors.js';
import { validatePassword } from '#lib/server/auth/password-policy.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { writeAudit } from '#lib/server/audit.js';

const schema = z.object({ password: z.string().max(256), confirm: z.string().max(256) });

export const actions: Actions = {
	default: async (event) => {
		const parsed = schema.safeParse(Object.fromEntries(await event.request.formData()));
		if (!parsed.success) return fail(400, { message: 'Enter and confirm your new password.' });
		if (parsed.data.password !== parsed.data.confirm)
			return fail(400, { message: 'The two passwords do not match.' });
		const problems = validatePassword(parsed.data.password);
		if (problems.length) return fail(400, { message: problems.join(' ') });

		try {
			await getAuth().api.resetPassword({
				body: { newPassword: parsed.data.password, token: event.params.token }
			});
		} catch (e) {
			if (authErrorCode(e) === 'INVALID_TOKEN') {
				return fail(400, {
					message:
						'This link is not valid any more. Request a new one from "Forgot your password?".'
				});
			}
			throw e;
		}
		await writeAudit({ action: 'auth.password_reset', ipAddress: ipOf(event) });
		redirect(303, '/login?notice=reset-done');
	}
};
