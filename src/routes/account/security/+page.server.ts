import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';
import { authErrorCode } from '#lib/server/auth/errors.js';
import { recordSignInFailure } from '#lib/server/auth/lockout.js';
import { validatePassword } from '#lib/server/auth/password-policy.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { writeAudit } from '#lib/server/audit.js';
import { getDb } from '#lib/server/db/client.js';
import { sendEmailQuietly } from '#lib/server/email/send.js';
import { securityNoticeEmail } from '#lib/server/email/templates.js';
import { requireSignedIn } from '#lib/server/authz/guard.js';

const NOTICES: Record<string, string> = {
	'2fa-on': 'Two-factor sign-in is on.',
	'2fa-required': 'Two-factor sign-in is required for your account, so it cannot be turned off.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	const a = requireSignedIn(locals);
	const key = url.searchParams.get('notice');
	return {
		twoFactorEnabled: a.twoFactorEnabled,
		requiresTwoFactor: a.requiresTwoFactor,
		mustSetUp: a.mustSetUpTwoFactor,
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

const pw = z.object({ password: z.string().min(1).max(256) });
const change = z.object({
	current: z.string().min(1).max(256),
	password: z.string().max(256),
	confirm: z.string().max(256)
});

export const actions: Actions = {
	changePassword: async (event) => {
		const a = requireSignedIn(event.locals);
		const p = change.safeParse(Object.fromEntries(await event.request.formData()));
		if (!p.success) return fail(400, { section: 'password', message: 'Fill in all three fields.' });
		if (p.data.password !== p.data.confirm)
			return fail(400, { section: 'password', message: 'The two new passwords do not match.' });
		const problems = validatePassword(p.data.password, { email: a.email });
		if (problems.length) return fail(400, { section: 'password', message: problems.join(' ') });
		try {
			await getAuth().api.changePassword({
				body: {
					currentPassword: p.data.current,
					newPassword: p.data.password,
					revokeOtherSessions: true
				},
				headers: event.request.headers
			});
		} catch (e) {
			if (authErrorCode(e) === 'INVALID_PASSWORD') {
				await recordSignInFailure(getDb(), a.email, ipOf(event)); // a stolen session cannot be used to guess the password
				return fail(400, { section: 'password', message: 'Your current password is not correct.' });
			}
			throw e;
		}
		await writeAudit({
			actorMemberId: a.memberId,
			action: 'auth.password_changed',
			targetType: 'member',
			targetId: a.memberId,
			ipAddress: ipOf(event)
		});
		await sendEmailQuietly(a.email, securityNoticeEmail('password_changed'));
		return { section: 'password', ok: 'Password changed. Other devices were signed out.' };
	},

	signOutOthers: async (event) => {
		requireSignedIn(event.locals);
		await getAuth().api.revokeOtherSessions({ headers: event.request.headers });
		return { section: 'sessions', ok: 'Other devices were signed out.' };
	},

	disableTwoFactor: async (event) => {
		const a = requireSignedIn(event.locals);
		if (a.requiresTwoFactor) return fail(403, { section: '2fa', message: NOTICES['2fa-required'] });
		const p = pw.safeParse(Object.fromEntries(await event.request.formData()));
		if (!p.success) return fail(400, { section: '2fa', message: 'Enter your password.' });
		try {
			await getAuth().api.disableTwoFactor({
				body: { password: p.data.password },
				headers: event.request.headers
			});
		} catch (e) {
			if (authErrorCode(e) === 'INVALID_PASSWORD') {
				await recordSignInFailure(getDb(), a.email, ipOf(event));
				return fail(400, { section: '2fa', message: 'Your password is not correct.' });
			}
			throw e;
		}
		await writeAudit({
			actorMemberId: a.memberId,
			action: 'auth.2fa_disabled',
			targetType: 'member',
			targetId: a.memberId,
			ipAddress: ipOf(event)
		});
		await sendEmailQuietly(a.email, securityNoticeEmail('two_factor_off'));
		return { section: '2fa', ok: 'Two-factor sign-in is off.' };
	},

	newBackupCodes: async (event) => {
		const a = requireSignedIn(event.locals);
		const p = pw.safeParse(Object.fromEntries(await event.request.formData()));
		if (!p.success) return fail(400, { section: 'codes', message: 'Enter your password.' });
		try {
			const r = (await getAuth().api.generateBackupCodes({
				body: { password: p.data.password },
				headers: event.request.headers
			})) as { backupCodes: string[] };
			await writeAudit({
				actorMemberId: a.memberId,
				action: 'auth.backup_codes_regenerated',
				targetType: 'member',
				targetId: a.memberId,
				ipAddress: ipOf(event)
			});
			return {
				section: 'codes',
				ok: 'New backup codes. Save them now; the old ones no longer work.',
				backupCodes: r.backupCodes
			};
		} catch (e) {
			if (authErrorCode(e) === 'INVALID_PASSWORD') {
				await recordSignInFailure(getDb(), a.email, ipOf(event));
				return fail(400, { section: 'codes', message: 'Your password is not correct.' });
			}
			throw e;
		}
	}
};
