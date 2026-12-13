# SP-6 — R2 download address check (before Phase 6a)

Phase 6 needs downloaded files to keep their real names (for example "Board minutes March 2026.pdf") instead of the random storage key. This script checks whether R2 supports that. It takes about a minute.

1. Unzip over the project.
2. `node scripts/add-npm-scripts-phase6.mjs` (adds `npm run spike:r2` to package.json, once).
3. `npm run spike:r2` (it uses the R2_* values already in your `.env`; it uploads one tiny file under `spike/`, runs six checks and deletes the file).
4. Paste the whole output back to me. Also run `npx prettier --write .` and `npm run lint` so I know the script passes your checks.

Checks 2 to 5 test the signed-address options I would like to use. Check 6 tests the fallback (the name stored with the file). I only need one of them to pass; I will build whichever passes.
