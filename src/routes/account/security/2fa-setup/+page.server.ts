import { fail, redirect } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';
import { authErrorCode } from '#lib/server/auth/errors.js';
import { recordSignInFailure } from '#lib/server/auth/lockout.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { writeAudit } from '#lib/server/audit.js';
import { getDb } from '#lib/server/db/client.js';
import { sendEmailQuietly } from '#lib/server/email/send.js';
import { securityNoticeEmail } from '#lib/server/email/templates.js';
import { requireSignedIn } from '#lib/server/authz/guard.js';

export const load: PageServerLoad = ({ locals }) => {
	const a = requireSignedIn(locals);
	if (a.twoFactorEnabled) redirect(303, '/account/security');
	return { required: a.requiresTwoFactor };
};

export const actions: Actions = {
	// Step 1: confirm the password, get the secret and the one-time backup codes.
	start: async (event) => {
		const a = requireSignedIn(event.locals);
		const p = z
			.object({ password: z.string().min(1).max(256) })
			.safeParse(Object.fromEntries(await event.request.formData()));
		if (!p.success) return fail(400, { message: 'Enter your password.' });
		try {
			const r = (await getAuth().api.enableTwoFactor({
				body: { password: p.data.password },
				headers: event.request.headers
			})) as {
				totpURI: string;
				backupCodes: string[];
			};
			const secret = new URL(r.totpURI).searchParams.get('secret') ?? '';
			const qr = await QRCode.toDataURL(r.totpURI, { margin: 1, width: 220 });
			return { setup: { qr, secret, backupCodes: r.backupCodes } };
		} catch (e) {
			if (authErrorCode(e) === 'INVALID_PASSWORD') {
				await recordSignInFailure(getDb(), a.email, ipOf(event));
				return fail(400, { message: 'Your password is not correct.' });
			}
			throw e;
		}
	},

	// Step 2: prove the app works by entering a code. Only then is two-factor switched on.
	confirm: async (event) => {
		const a = requireSignedIn(event.locals);
		const p = z
			.object({ code: z.string().trim().min(6).max(10) })
			.safeParse(Object.fromEntries(await event.request.formData()));
		if (!p.success) return fail(400, { message: 'Enter the 6-digit code.' });
		try {
			await getAuth().api.verifyTOTP({
				body: { code: p.data.code.replace(/\s+/g, ''), trustDevice: false },
				headers: event.request.headers
			});
		} catch {
			// console.error('[2fa-setup confirm]', authErrorCode(e), (e as Error)?.message, e);
			return fail(400, {
				message: 'That code is not correct. Check the time on your phone and try again.'
			});
		}
		await writeAudit({
			actorMemberId: a.memberId,
			action: 'auth.2fa_enabled',
			targetType: 'member',
			targetId: a.memberId,
			ipAddress: ipOf(event)
		});
		await sendEmailQuietly(a.email, securityNoticeEmail('two_factor_on'));
		redirect(303, '/account/security?notice=2fa-on');
	}
};
