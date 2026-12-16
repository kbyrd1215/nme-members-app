// Inserts the classifications, roles, permissions and starter event and race types that are missing. Safe to run any time. npm run db:seed
import 'dotenv/config';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import { seedAuthz } from '../src/lib/server/authz/seed.js';
import { seedEventTypes } from '../src/lib/server/events/seed.js';
import { seedForumCategories } from '../src/lib/server/forum/seed.js';
import { seedRaceTypes } from '../src/lib/server/races/seed.js';

neonConfig.webSocketConstructor = ws;
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set.');

const pool = new Pool({ connectionString: url });
try {
	const db = drizzle(pool);
	await seedAuthz(db);
	await seedEventTypes(db);
	await seedRaceTypes(db);
	await seedForumCategories(db);
	console.log('Seed data is in place.');
} finally {
	await pool.end();
}
