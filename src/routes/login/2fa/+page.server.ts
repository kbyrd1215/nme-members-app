import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';
import { authErrorCode } from '#lib/server/auth/errors.js';
import {
	clearSignInFailures,
	isSignInLocked,
	recordSignInFailure
} from '#lib/server/auth/lockout.js';
import { PENDING_2FA_COOKIE } from '#lib/server/auth/cookies.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { writeAudit } from '#lib/server/audit.js';
import { getDb } from '#lib/server/db/client.js';

const schema = z.object({
	code: z.string().trim().min(6).max(20),
	mode: z.enum(['totp', 'backup'])
});

export const load: PageServerLoad = ({ cookies, locals }) => {
	if (locals.auth) redirect(303, '/');
	if (!cookies.get(PENDING_2FA_COOKIE)) redirect(303, '/login?notice=restart');
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		const email = event.cookies.get(PENDING_2FA_COOKIE);
		if (!email) redirect(303, '/login?notice=restart');
		const parsed = schema.safeParse(Object.fromEntries(await event.request.formData()));
		if (!parsed.success)
			return fail(400, {
				message: 'Enter the code from your authenticator app, or a backup code.'
			});

		const db = getDb();
		const ip = ipOf(event);
		if (await isSignInLocked(db, email, ip)) {
			return fail(429, { message: 'Too many failed attempts. Sign-in is paused for 15 minutes.' });
		}

		try {
			const code = parsed.data.code.replace(/\s+/g, '');
			if (parsed.data.mode === 'backup') {
				await getAuth().api.verifyBackupCode({ body: { code }, headers: event.request.headers });
			} else {
				await getAuth().api.verifyTOTP({
					body: { code, trustDevice: false },
					headers: event.request.headers
				});
			}
		} catch (e) {
			const c = authErrorCode(e);
			// The challenge is gone (expired, or too many wrong codes): start again from the password.
			if (c === 'INVALID_TWO_FACTOR_COOKIE' || c === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE') {
				event.cookies.delete(PENDING_2FA_COOKIE, { path: '/login' });
				redirect(303, '/login?notice=restart');
			}
			// A genuine wrong code. Only these count toward the lockout, so nobody can lock an account by guessing without a challenge.
			await recordSignInFailure(db, email, ip);
			return fail(400, { message: 'That code is not correct.' });
		}

		event.cookies.delete(PENDING_2FA_COOKIE, { path: '/login' });
		await clearSignInFailures(db, email);
		await writeAudit({
			action: 'auth.signed_in',
			ipAddress: ip,
			detail: { twoFactor: true, method: parsed.data.mode }
		});
		redirect(303, '/');
	}
};
