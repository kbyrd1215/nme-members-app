// Adds the Phase 4 npm script to package.json. Run once: node scripts/add-npm-scripts-phase4.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.scripts = { ...pkg.scripts, 'quotes:import': 'tsx scripts/import-quotes.ts' };
writeFileSync('package.json', JSON.stringify(pkg, null, '\t') + '\n');
console.log('Added quotes:import to package.json');
