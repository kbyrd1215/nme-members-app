// Adds the SP-6 spike script to package.json. Run once: node scripts/add-npm-scripts-phase6.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.scripts = { ...pkg.scripts, 'spike:r2': 'tsx scripts/spike-r2-download.ts' };
writeFileSync('package.json', JSON.stringify(pkg, null, '\t') + '\n');
console.log('Added spike:r2 to package.json');
