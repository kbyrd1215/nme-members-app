import { getRequestEvent } from '$app/server';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getConfig } from '../config.js';
import { getDb } from '../db/client.js';
import { sendEmailQuietly } from '../email/send.js';
import { passwordResetEmail } from '../email/templates.js';
import { buildAuth, type Auth } from './auth-factory.js';

let instance: Auth | undefined;

/**
 * The application never mounts Better Auth's own HTTP routes. Every sign-in, reset and 2FA step goes
 * through our form actions, which add lockout, audit and the account-status checks. That keeps the
 * attack surface to routes we wrote and tested (deny by default).
 */
export function getAuth(): Auth {
	if (instance) return instance;
	const config = getConfig();
	if (!config.BETTER_AUTH_SECRET)
		throw new Error('BETTER_AUTH_SECRET must be set (32+ characters).');
	instance = buildAuth({
		db: getDb(),
		baseURL: config.APP_ORIGIN,
		secret: config.BETTER_AUTH_SECRET,
		sendResetPassword: async ({ email, token }) => {
			const url = `${config.APP_ORIGIN}/reset-password/${encodeURIComponent(token)}`;
			// Awaited: on serverless hosting, work left running after the response can be cut off.
			await sendEmailQuietly(email, passwordResetEmail(url));
		},
		extraPlugins: [sveltekitCookies(getRequestEvent)] // must be last
	});
	return instance;
}
