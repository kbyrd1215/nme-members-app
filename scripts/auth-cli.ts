// SPIKE ONLY. Used just by `npx auth@latest generate`. The CLI cannot resolve SvelteKit
// imports ($app/..., #lib/...), so this file has none and exports the instance as `auth`.
// Keep the options that change the TABLES (plugins, rateLimit storage) identical to
// src/lib/server/auth/spike-auth.ts.
import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin, twoFactor } from 'better-auth/plugins';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({
	connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
});
const db = drizzle(pool);

export const auth = betterAuth({
	baseURL: 'http://localhost:5173',
	secret: 'cli-only-secret-cli-only-secret-cli-only-secret',
	database: drizzleAdapter(db, { provider: 'pg' }),
	emailAndPassword: { enabled: true },
	rateLimit: { enabled: true, storage: 'database' },
	plugins: [admin(), twoFactor({ issuer: 'NME Members' })]
});
