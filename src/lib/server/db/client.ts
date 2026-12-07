import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import { getConfig } from '../config';
// import * as schema from './schema';
import * as appSchema from './schema.js';
import * as authSchema from './auth-schema.js';
import * as identitySchema from './identity-schema.js';

const schema = { ...appSchema, ...authSchema, ...identitySchema };

// The WebSocket-based driver is used (not the HTTP one) because Phase 1 needs transactions.
// Node needs a WebSocket implementation supplied. Spike SP-4 confirms this works on Netlify.
neonConfig.webSocketConstructor = ws;

function create() {
	const pool = new Pool({ connectionString: getConfig().DATABASE_URL });
	return drizzle(pool, { schema });
}

let db: ReturnType<typeof create> | undefined;

export function getDb() {
	return (db ??= create());
}

export type Db = ReturnType<typeof getDb>;
