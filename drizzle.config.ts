import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Migrations use the direct (unpooled) connection when it is available.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL (or DATABASE_URL_UNPOOLED) before running migrations.');

export default defineConfig({
	dialect: 'postgresql',
	schema: [
		'./src/lib/server/db/schema.ts',
		'./src/lib/server/db/auth-schema.ts',
		'./src/lib/server/db/identity-schema.ts'
	],
	out: './src/lib/server/db/migrations',
	dbCredentials: { url }
});
