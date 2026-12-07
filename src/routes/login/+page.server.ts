import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';
import { authErrorCode } from '#lib/server/auth/errors.js';
import {
	clearSignInFailures,
	isSignInLocked,
	normaliseEmail,
	recordSignInFailure
} from '#lib/server/auth/lockout.js';
import { PENDING_2FA_COOKIE } from '#lib/server/auth/cookies.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { writeAudit } from '#lib/server/audit.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/client.js';
import { user as userTable } from '#lib/server/db/auth-schema.js';
import { sendEmailQuietly } from '#lib/server/email/send.js';
import { securityNoticeEmail } from '#lib/server/email/templates.js';
import { eq } from 'drizzle-orm';

const NOTICES: Record<string, string> = {
	'welcome-done': 'Your password is set. Sign in below.',
	'reset-done': 'Your password was changed. Sign in with the new one.',
	'reset-sent':
		'If that address belongs to an active member, a reset link is on its way. It works for 1 hour.',
	restart: 'Please sign in again.',
	'signed-out': 'You have been signed out.'
};

const schema = z.object({
	email: z.string().trim().min(3).max(254),
	password: z.string().min(1).max(256)
});
const SAME_MESSAGE = 'The email or password is not correct.'; // identical for unknown email and wrong password (T6)
const LOCKED_MESSAGE = 'Too many failed attempts. Sign-in is paused for 15 minutes.';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.auth) redirect(303, '/');
	const key = url.searchParams.get('notice');
	return { notice: key ? (NOTICES[key] ?? null) : null };
};

export const actions: Actions = {
	default: async (event) => {
		const parsed = schema.safeParse(Object.fromEntries(await event.request.formData()));
		// if (!parsed.success) return fail(400, { message: SAME_MESSAGE });
		if (!parsed.success) return fail(400, { message: SAME_MESSAGE, email: '' });
		const email = normaliseEmail(parsed.data.email);
		const ip = ipOf(event);
		const db = getDb();

		if (await isSignInLocked(db, email, ip)) return fail(429, { message: LOCKED_MESSAGE, email });

		// eslint-disable-next-line no-useless-assignment
		let twoFactorRequired = false;
		try {
			const result = (await getAuth().api.signInEmail({
				body: { email, password: parsed.data.password },
				headers: event.request.headers
			})) as { twoFactorRedirect?: boolean };
			twoFactorRequired = result?.twoFactorRedirect === true;
		} catch (e) {
			const code = authErrorCode(e);
			if (code === 'BANNED_USER') {
				return fail(403, {
					message: 'This account is deactivated. Please contact site admininstrator.',
					email
				});
			}
			if (
				code === 'INVALID_EMAIL_OR_PASSWORD' ||
				code === 'INVALID_PASSWORD' ||
				code === 'USER_NOT_FOUND'
			) {
				const { justLocked } = await recordSignInFailure(db, email, ip);
				if (justLocked) {
					const [u] = await db
						.select({ id: userTable.id })
						.from(userTable)
						.where(eq(userTable.email, email))
						.limit(1);
					if (u) await sendEmailQuietly(email, securityNoticeEmail('lockout'));
					await writeAudit({
						action: 'auth.locked_out',
						targetType: 'user',
						targetId: u?.id,
						ipAddress: ip
					});
				}
				return fail(400, { message: justLocked ? LOCKED_MESSAGE : SAME_MESSAGE, email });
			}
			throw e;
		}

		if (twoFactorRequired) {
			// Remember who is mid-sign-in, so wrong codes count against the right account. Not a credential.
			event.cookies.set(PENDING_2FA_COOKIE, email, {
				path: '/login',
				httpOnly: true,
				sameSite: 'lax',
				secure: getConfig().APP_ENV === 'production',
				maxAge: 60 * 10
			});
			redirect(303, '/login/2fa');
		}

		await clearSignInFailures(db, email);
		await writeAudit({ action: 'auth.signed_in', ipAddress: ip, detail: { twoFactor: false } });
		redirect(303, '/');
	}
};
