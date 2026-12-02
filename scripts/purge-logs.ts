// Deletes error_log rows older than 90 days. audit_log is never purged.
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
} finally {
	await pool.end();
}
