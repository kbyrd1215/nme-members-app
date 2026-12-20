# Phase 10c: backup, recovery and operations

## Files in this zip

- `.github/workflows/backup.yml` (changed): encrypts to up to three key holders, checks the dump is readable, `test_failure` option for T400.
- `.github/workflows/backup-files.yml` (new): nightly copy of the private file bucket to `files/` in the backup bucket; never deletes.
- `.github/workflows/backup-check.yml` (new): daily check that backups are fresh.
- `docs/RUNBOOK.md` (rewritten), `docs/ADMIN_GUIDE.md` (new), `docs/GOLIVE.md` (new), `docs/PHASE10C.md` (this file).
- `src/lib/server/ops-guards.test.ts` (new): structure tests for the workflows and docs.

No change to the app itself, the database or permissions.

## What you set up first (about 20 minutes)

1. Cloudflare: create a **read-only** API token limited to the **live file bucket**. Note its key id, secret and the bucket name.
2. Cloudflare: confirm the backup bucket has lifecycle rules for `daily/` (30 days) and `monthly/` (365 days) and **none** for `files/` or `status/`.
3. GitHub, Settings, Secrets and variables, Actions: add `R2_FILES_READ_ACCESS_KEY_ID`, `R2_FILES_READ_SECRET_ACCESS_KEY`, `R2_FILES_BUCKET`. (`AGE_PUBLIC_KEY_2` and `AGE_PUBLIC_KEY_3` stay unset until a second holder is chosen.)
4. Unzip, run `npm run check`, `npm run lint`, `npm test`, then push. The workflows only appear in GitHub after the push.

## Checklist

| #    | What to do                                                                                                                                                             | Expected                                                                                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| T395 | Open the backup bucket after a few nights; run "Nightly database backup" by hand if needed                                                                             | A `daily/` file for each of the last 7 days; a `monthly/` file after the 1st                              |
| T396 | Do the restore test in RUNBOOK section 5 into a scratch Neon branch                                                                                                    | Restores without errors; row counts match production                                                      |
| T397 | Ask another person to follow RUNBOOK section 5 using only the page (they need a copy of the private key from you for this one test, handed over safely, then removed)  | They finish; every gap they hit is fixed in the runbook                                                   |
| T398 | Actions, "Nightly file backup", Run workflow                                                                                                                           | Succeeds; `files/` appears in the backup bucket; the log says the backup count is at least the live count |
| T399 | Upload a test document in the app; run the file backup; delete the test document's file from the live bucket (Cloudflare dashboard); restore it with RUNBOOK section 6 | The file is still in the backup and you can put it back; the app opens it again                           |
| T400 | Actions, "Nightly database backup", Run workflow, tick **test_failure**                                                                                                | The run fails at the first step and you receive GitHub's failure email                                    |
| T401 | After the uptime service is chosen and set up: use its test or pause the target briefly                                                                                | You receive an alert                                                                                      |
| T402 | Using only docs/ADMIN_GUIDE.md: add a member, change a classification, publish a news item (then remove the test items)                                                | Each task works as written; fix the guide where it did not                                                |
| T403 | Follow "Lost authenticator" with a test account and a second administrator (or the developer's second account)                                                         | The member can enrol again; **member.2fa_reset** is in the audit log                                      |
| T404 | RUNBOOK section 7 with a test deploy                                                                                                                                   | The earlier build is live again; then restart auto publishing                                             |
| T405 | Read docs/GOLIVE.md against the live settings                                                                                                                          | Every line is true or has an owner and a date                                                             |
| T406 | Fill in the restore test log (RUNBOOK section 11)                                                                                                                      | Entered                                                                                                   |

Also: run "Check that backups are fresh" by hand after T398. It should pass. T400 tests only the failure email for the database backup; the freshness check proves itself when a backup is genuinely late.

## Not decided yet (placeholders, by your choice)

- Second and third backup key holders: RUNBOOK sections 1 and 3 have empty rows; GOLIVE items 6 to 8 and 10 stay open until they are chosen.
- Uptime monitor: see the options in the message that came with this zip.
