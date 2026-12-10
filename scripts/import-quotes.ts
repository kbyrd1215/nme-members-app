// Bulk-loads dashboard quotes from a CSV file you provide. Safe to re-run: quotes already stored are skipped.
//   npm run quotes:import -- path\to\quotes.csv --dry-run     (check the file; changes nothing)
//   npm run quotes:import -- path\to\quotes.csv               (import)
//   npm run quotes:import -- path\to\quotes.csv --inactive    (import, but leave them switched off)
// CSV format: a header row with a "text" column and an optional "author" column. Save from Excel as "CSV UTF-8".
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import { auditLog } from '../src/lib/server/db/schema.js';
import { quote } from '../src/lib/server/db/identity-schema.js';
import { planImport } from '../src/lib/server/quotes/csv.js';
import { quoteKey } from '../src/lib/server/quotes/rules.js';

neonConfig.webSocketConstructor = ws;

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const inactive = args.includes('--inactive');
if (!file) {
	console.error('Usage: npm run quotes:import -- <file.csv> [--dry-run] [--inactive]');
	process.exit(1);
}

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set.');

let csv: string;
try {
	csv = readFileSync(file, 'utf8');
} catch {
	console.error(`Cannot read the file: ${file}`);
	process.exit(1);
}

const pool = new Pool({ connectionString: url });
try {
	const db = drizzle(pool);
	const existing = new Set(
		(await db.select({ text: quote.text }).from(quote)).map((r) => quoteKey(r.text))
	);
	const plan = planImport(csv, existing);
	if ('error' in plan) {
		console.error(plan.error);
		process.exitCode = 1;
	} else {
		console.log(`Rows that can be imported: ${plan.valid.length}`);
		console.log(
			`Already in the database or repeated in the file (skipped): ${plan.duplicates.length}${plan.duplicates.length ? ` (rows ${plan.duplicates.map((d) => d.row).join(', ')})` : ''}`
		);
		console.log(`Rejected: ${plan.rejected.length}`);
		for (const r of plan.rejected) console.log(`  row ${r.row}: ${r.reason}`);
		if (dryRun) {
			console.log('Dry run: nothing was changed.');
		} else if (plan.valid.length === 0) {
			console.log('Nothing to import.');
		} else {
			await db.transaction(async (tx) => {
				for (let i = 0; i < plan.valid.length; i += 100) {
					await tx
						.insert(quote)
						.values(
							plan.valid
								.slice(i, i + 100)
								.map((q) => ({ text: q.text, author: q.author, active: !inactive }))
						);
				}
				await tx.insert(auditLog).values({
					action: 'quote.imported',
					targetType: 'quote',
					detail: { imported: plan.valid.length, active: !inactive }
				});
			});
			console.log(
				`Imported ${plan.valid.length} quote${plan.valid.length === 1 ? '' : 's'}${inactive ? ' (inactive)' : ''}.`
			);
		}
	}
} finally {
	await pool.end();
}
