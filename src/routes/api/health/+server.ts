import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/client.js';

const headers = { 'Cache-Control': 'no-store' };

// Public. Reveals only whether the app and database answer, and how long the database took (spike SP-4).
export const GET = async () => {
	const started = performance.now();
	try {
		await getDb().execute(sql`select 1`);
		return json({ ok: true, db: true, dbMs: Math.round(performance.now() - started) }, { headers });
	} catch (err) {
		console.error('health check failed', err);
		return json({ ok: false, db: false }, { status: 503, headers });
	}
};
