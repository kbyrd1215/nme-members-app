// Deletes error_log rows older than 90 days and upload tickets that expired more than a day ago. audit_log is never purged.
import 'dotenv/config';
import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set.');

const pool = new Pool({ connectionString: url });
try {
	const result = await pool.query(`delete from error_log where at < now() - interval '90 days'`);
	console.log(`Deleted ${result.rowCount ?? 0} error_log rows older than 90 days.`);
	// An open upload ticket that nobody confirmed. The files wait under pending/ and are removed by the bucket's 1-day rule; the row only
	// records who asked, so it is tidied here (Phase 10a). The table names are fixed, never taken from input.
	for (const table of [
		'photo_upload',
		'document_upload',
		'race_photo_upload',
		'content_image_upload'
	]) {
		const gone = await pool.query(
			`delete from ${table} where expires_at < now() - interval '1 day'`
		);
		console.log(`Deleted ${gone.rowCount ?? 0} expired rows from ${table}.`);
	}
} finally {
	await pool.end();
}
