// SPIKE ONLY - throwaway configuration used to answer SP-1..SP-3. Not the Phase 1 design.
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin, twoFactor } from 'better-auth/plugins';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/client.js';
// import * as schema from '#lib/server/db/schema.js';
import * as appSchema from '#lib/server/db/schema.js';
import * as authSchema from '#lib/server/db/auth-schema.js';

let instance: ReturnType<typeof create> | undefined;

function create() {
	const config = getConfig();
	return betterAuth({
		baseURL: config.APP_ORIGIN,
		secret: config.BETTER_AUTH_SECRET,
		// database: drizzleAdapter(getDb(), { provider: 'pg', schema }),
		database: drizzleAdapter(getDb(), { provider: 'pg', schema: { ...appSchema, ...authSchema } }),
		emailAndPassword: {
			enabled: true,
			disableSignUp: true,
			minPasswordLength: 12,
			resetPasswordTokenExpiresIn: 60 * 60, // 1 hour, differs from the 72 h invitation
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: async ({ user, url }) => {
				console.log(`[spike] reset link for ${user.email}: ${url}`);
			}
		},
		session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
		rateLimit: {
			enabled: true, // off by default in development
			storage: 'database',
			window: 60,
			max: 100,
			customRules: { '/sign-in/email': { window: 60, max: 5 } }
		},
		plugins: [
			admin({ defaultRole: 'user' }),
			twoFactor({ issuer: 'NME Members' }),
			sveltekitCookies(getRequestEvent) // must be last
		]
	});
}

export function getSpikeAuth() {
	return (instance ??= create());
}
