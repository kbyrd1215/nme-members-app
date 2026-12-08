// Builds the Better Auth instance. No SvelteKit imports here, so the bootstrap script can use it too.
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin, twoFactor } from 'better-auth/plugins';
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import * as authSchema from '../db/auth-schema.js';

export type AuthOptions = {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	db: NeonDatabase<any>;
	baseURL: string;
	secret: string;
	/** Called with the raw reset token. We build our own link, because we do not mount Better Auth's HTTP routes. */
	sendResetPassword: (data: { email: string; token: string }) => Promise<void>;
	/** Extra plugins that must come last (the SvelteKit cookie plugin). */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	extraPlugins?: any[];
};

export function buildAuth(o: AuthOptions) {
	return betterAuth({
		baseURL: o.baseURL,
		secret: o.secret,
		database: drizzleAdapter(o.db, { provider: 'pg', schema: authSchema }),
		emailAndPassword: {
			enabled: true,
			disableSignUp: true, // REQ-USER-001: accounts are created by administrators only
			minPasswordLength: 12,
			maxPasswordLength: 128,
			resetPasswordTokenExpiresIn: 60 * 60, // 1 hour; the invitation is separate and lasts 72 hours
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: async ({ user, token }) =>
				o.sendResetPassword({ email: user.email, token })
		},
		session: {
			expiresIn: 60 * 60 * 24 * 14, // 14 days, renewed daily (P-04)
			updateAge: 60 * 60 * 24
			// No cookieCache: a deactivated member must be refused on the very next request.
		},
		// Rate limiting is done by our own database counters (lockout.ts); sign-in goes through our form actions.
		rateLimit: { enabled: false },
		plugins: [
			admin({ defaultRole: 'user' }),
			twoFactor({ issuer: 'NME Members' }),
			// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- extra plugins are loosely typed on purpose
			...(o.extraPlugins ?? [])
		]
	});
}

export type Auth = ReturnType<typeof buildAuth>;
