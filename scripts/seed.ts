// Inserts the classifications, roles and permissions that are missing. Safe to run any time. npm run db:seed
import 'dotenv/config';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import { seedAuthz } from '../src/lib/server/authz/seed.js';

neonConfig.webSocketConstructor = ws;
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set.');

const pool = new Pool({ connectionString: url });
try {
	await seedAuthz(drizzle(pool));
	console.log('Seed data is in place.');
} finally {
	await pool.end();
}
