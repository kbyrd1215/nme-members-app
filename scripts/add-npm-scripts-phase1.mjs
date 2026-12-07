// Adds the Phase 1 npm scripts to package.json. Run once: node scripts/add-npm-scripts-phase1.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.scripts = {
	...pkg.scripts,
	'db:seed': 'tsx scripts/seed.ts',
	'admin:bootstrap': 'tsx scripts/bootstrap-admin.ts'
};
writeFileSync('package.json', JSON.stringify(pkg, null, '\t') + '\n');
console.log('Added db:seed and admin:bootstrap to package.json');
