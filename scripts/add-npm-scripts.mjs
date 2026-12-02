// Adds the Phase 0 npm scripts to package.json. Run once: node scripts/add-npm-scripts.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.scripts = {
	...pkg.scripts,
	'db:generate': 'drizzle-kit generate',
	'db:migrate': 'drizzle-kit migrate',
	'db:studio': 'drizzle-kit studio',
	'maintenance:purge-logs': 'tsx scripts/purge-logs.ts'
};
writeFileSync('package.json', JSON.stringify(pkg, null, '\t') + '\n');
console.log('Added db:generate, db:migrate, db:studio and maintenance:purge-logs to package.json');
