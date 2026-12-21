# Runbook: backups, restores and operations

Written so that a trusted person other than the developer can follow it with only this page. Commands are shown for Windows PowerShell; on Mac or Linux the commands are the same except for setting environment variables (`export NAME=value`).

## 1. Who can get in

Last reviewed: December 19, 2026. **Today one person (the developer and administrator) is the only one with access to every account below.** The point of this table is to fix that before launch (see GOLIVE.md).

| Account                                 | What it holds                                      | Who can sign in today  | Second person (to fill in)                   |
| --------------------------------------- | -------------------------------------------------- | ---------------------- | -------------------------------------------- |
| GitHub (repository, Actions secrets)    | Code, backup workflows, backup keys' public halves | Developer              | _not yet chosen_                             |
| Neon                                    | Production database                                | Developer              | _not yet chosen_                             |
| Netlify                                 | The website, environment variables                 | Developer              | _not yet chosen_                             |
| Cloudflare (R2)                         | Private file bucket and backup bucket              | Developer              | _not yet chosen_                             |
| Resend                                  | Sends the app's email                              | Developer              | _not yet chosen_                             |
| Domain registrar and DNS                | northmississippiendurance.org                      | _developer to confirm_ | _not yet chosen_                             |
| App: System Administrator role          | Everything in the app                              | Developer              | _second System Administrator not yet chosen_ |
| Backup decryption key (age private key) | Opens the database backups                         | Developer              | _second key holder not yet chosen_           |

How to add a second person safely: invite them to each service with their own login (never share a password). In the app, give them the System Administrator role so they can reset two-factor for you. For the backup key, follow section 3.

## 2. One-time backup setup

1. **Create the encryption key pair** on your own computer (install `age` first):
   ```
   age-keygen -o nme-backup-key.txt
   ```
   It prints a public key beginning `age1...`. Put the **public** key in the GitHub secret `AGE_PUBLIC_KEY`.
   **Use a standard key, not a post-quantum one.** A standard public key starts with `age1` followed by letters and digits and is about 62 characters long. A post-quantum key starts with `age1pq1` and is much longer. GitHub's runner has an older `age` that cannot use them, and the workflow stops with a message if it sees one.
   Store `nme-backup-key.txt` (the private key) in your password manager and a second safe place.
   **Without it the backups cannot be opened. Never commit it and never put it in GitHub.**
2. **Create a separate R2 bucket** for backups (not the file bucket) and an R2 API token limited to that bucket with object read and write.
3. **Add lifecycle rules** to the backup bucket in the Cloudflare dashboard: delete objects under `daily/` after 30 days and under `monthly/` after 365 days. **Do not add a rule for `files/` or `status/`.** (The dashboard wording may differ slightly.)
4. **Create a read-only R2 token for the file bucket**: object read only, limited to the file bucket. It is used only by the nightly file copy, so even if it leaked it could not change or delete the club's files.
5. **Add GitHub repository secrets** (Settings, Secrets and variables, Actions):

   | Secret                                                                              | What it is                                                      |
   | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
   | `DATABASE_URL_UNPOOLED`                                                             | Production Neon direct connection string                        |
   | `AGE_PUBLIC_KEY`                                                                    | First key holder's public key (`age1...`)                       |
   | `AGE_PUBLIC_KEY_2`, `AGE_PUBLIC_KEY_3`                                              | Optional: second and third key holders' public keys (section 3) |
   | `R2_ACCOUNT_ID`                                                                     | Cloudflare account id                                           |
   | `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`, `R2_BACKUP_BUCKET`        | Write key and name of the backup bucket                         |
   | `R2_FILES_READ_ACCESS_KEY_ID`, `R2_FILES_READ_SECRET_ACCESS_KEY`, `R2_FILES_BUCKET` | Read-only key and name of the live file bucket                  |

6. **Add a repository variable** `PG_MAJOR` equal to the Postgres major version shown in your Neon project (the workflow defaults to 17). `pg_dump` must match the server's major version.
7. In GitHub, Settings, Notifications, make sure failed workflow runs email you (and the second person, once chosen).
8. **Run each workflow once by hand** (Actions, then the workflow, then Run workflow): "Nightly database backup", "Nightly file backup", "Check that backups are fresh". Confirm files appear under `daily/` and `files/` and that the check passes.

What runs automatically:

| Workflow                     | When (UTC)    | What it does                                                                                                                                                        | If it fails                        |
| ---------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Nightly database backup      | 07:17 daily   | Dumps the database, checks the dump can be read, encrypts it for every key holder, uploads to `daily/` (and `monthly/` on the 1st)                                  | GitHub emails the repository owner |
| Nightly file backup          | 07:47 daily   | Copies new and changed files from the live file bucket to `files/` in the backup bucket. **Never deletes.** Checks the count and writes `status/files-last-run.txt` | GitHub emails the repository owner |
| Check that backups are fresh | 14:23 daily   | Fails if the newest database backup or the file-copy marker is more than 36 hours old (this catches runs GitHub silently skipped)                                   | GitHub emails the repository owner |
| Weekly maintenance           | Sundays 08:41 | Removes old logs and abandoned upload tickets                                                                                                                       | GitHub emails the repository owner |

Cost and size: the file copy downloads the whole live file bucket to the runner each night and uploads only what is new. Reading from R2 costs nothing for data leaving to GitHub's runner within the free allowances at this size; the backup bucket grows with the files. Check "Storage" in the Cloudflare dashboard each quarter against the free allowance.

## 3. Adding or changing backup key holders

Goal: at least two people (ideally three) can each open the backups with their own private key, so losing one person or one key does not lose the backups.

1. The new key holder generates **their own** key pair on their own computer (`age-keygen -o their-key.txt`) and keeps the private key in their own password manager and a second safe place. They send you **only the public key** (the `age1...` line). Never ask for or send a private key.
2. Add that public key as `AGE_PUBLIC_KEY_2` (then `AGE_PUBLIC_KEY_3`) in GitHub secrets.
3. Run "Nightly database backup" by hand; the log says "Encrypting for 2 key holder(s)".
4. **Older backups are still only for the old key.** Re-encrypt the ones you want to keep: download the newest monthly file, decrypt it with your key, encrypt again for all holders, upload it back to `monthly/` with the same name. (Daily files expire in 30 days anyway.)
5. Have the new holder do the restore test (section 6) with **their** key on the new backup. A key is not "set up" until they have opened a backup with it.
6. Write the person and date below. Remove a person by deleting their secret; backups made afterwards are no longer readable by them (older ones still are).

| Key holder                      | Added | Opened a backup with their key (date) |
| ------------------------------- | ----- | ------------------------------------- |
| Developer                       |       |                                       |
| _second holder: not yet chosen_ |       |                                       |

## 4. Alerts and uptime

- **Failed backups:** GitHub emails when a workflow run fails (section 2, step 7).
- **Skipped backups:** the freshness check fails if a backup is more than 36 hours old.
- **Website down:** an uptime monitor calls `https://members.northmississippiendurance.org/api/health` (public; it says only whether the app and database answer) and emails when it fails twice in a row. _Service not yet chosen (see the Phase 10c notes); write it here when it is: service, account owner, alert addresses._
- **Monthly check (first of the month):** open the backup bucket and confirm a `daily/` file for each of the last several days and a new `monthly/` file.

## 5. Restore the database (test before launch, then every 6 months)

You need: `age`, the AWS CLI, and `pg_restore` of the **same major version** as the server (see `PG_MAJOR`), and your private key file.

1. In Neon, create a scratch branch from production (or a new project) and copy its **direct** connection string:
   ```
   $env:SCRATCH_URL = "postgresql://...direct string..."
   ```
2. Download and decrypt a backup. Set the R2 values first (`$env:AWS_ACCESS_KEY_ID`, `$env:AWS_SECRET_ACCESS_KEY` from the backup token, `$env:AWS_DEFAULT_REGION = "auto"`):
   ```
   aws s3 ls s3://BUCKET/daily/ --endpoint-url https://ACCOUNT_ID.r2.cloudflarestorage.com
   aws s3 cp s3://BUCKET/daily/nme-YYYY-MM-DD.dump.age . --endpoint-url https://ACCOUNT_ID.r2.cloudflarestorage.com
   age -d -i nme-backup-key.txt -o nme.dump nme-YYYY-MM-DD.dump.age
   ```
3. Restore:
   ```
   pg_restore --no-owner --no-privileges --clean --if-exists --dbname "$env:SCRATCH_URL" nme.dump
   (copy the db connection string directly in; env not working)

   ```
   Messages that an object "does not exist, skipping" are normal on an empty database.
4. Run this query on both production and the scratch copy. The row counts must match (a few rows of difference in logs or sessions are normal if the backup is a day old; the member, event, article and document tables should match the backup date):
   ```sql
   select table_name,
          (xpath('/row/c/text()',
                 query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text::int as row_count
   from information_schema.tables
   where table_schema = 'public' and table_type = 'BASE TABLE'
   order by 1;
   ```
5. **Delete** the scratch branch and the downloaded `.dump` and `.age` files.
6. Write the date and result in the table in section 10.

**A real recovery** (the production database is lost or damaged) uses the same steps, but restore into a new Neon project, then change the `DATABASE_URL` and `DATABASE_URL_UNPOOLED` values in Netlify and GitHub to the new project, redeploy, and sign in. For a mistake made in the last few hours, Neon's built-in point-in-time restore (free plan: 6 hours, as checked in December 2026) is faster; use it first, then fall back to the backup.

## 6. Restore a file from the backup

1. List what is there: `aws s3 ls s3://BACKUP_BUCKET/files/ --recursive --endpoint-url https://ACCOUNT_ID.r2.cloudflarestorage.com` (use the backup bucket's write or read key).
2. Copy it back into the live bucket under **exactly the same key** (the path after `files/`):
   ```
   aws s3 cp s3://BACKUP_BUCKET/files/KEY ./restored-file --endpoint-url https://ACCOUNT_ID.r2.cloudflarestorage.com
   aws s3 cp ./restored-file s3://LIVE_BUCKET/KEY --endpoint-url https://ACCOUNT_ID.r2.cloudflarestorage.com
   ```
   (The second command needs a key that can write to the live bucket; use the Cloudflare dashboard's upload if you have no such key at hand. The nightly job's read-only key cannot write, on purpose.)
3. Open the document or picture in the app to confirm it loads.

Files are stored unencrypted in the backup bucket, which is private and in the same Cloudflare account as the live bucket. If the club later wants the copies encrypted, that is a change to the workflow.

## 7. Roll back a bad deploy

The previous version of the site is still available in Netlify. This does not rebuild anything and costs no build credits (Netlify docs, December 2026).

1. Netlify, then the site, then **Deploys**.
2. Open the last deploy that worked (marked "Published" earlier, with a green "Production" label).
3. Click **Publish deploy**. The old version is live at once.
4. **Stop new commits replacing it:** on the Deploys page click **Stop auto publishing** (the site stays on the version you chose; later commits still build but do not go live).
5. Fix the problem in the code, check that the new deploy works from its own deploy link, then **Start auto publishing** and publish that deploy.

If the bad deploy included a **database migration**, rolling back the website does not roll back the database. Migrations are written to be additive (see section 9), so the old site normally still works; if it does not, restore the database (section 5) or use Neon point-in-time restore.

## 8. Lost authenticator

- **A member lost their phone:** a System Administrator opens Admin, Members, the member, and clicks **Reset two-factor**. The member's sessions end, they get an email, and at their next sign-in they are taken through two-factor setup again. The action is in the audit log. Any other System Administrator can do it; **nobody can reset their own**.
- **They have backup codes:** on the sign-in code screen, "Use a backup code instead". Each code works once.
- **You are the only System Administrator and you lost your authenticator and backup codes:** the app cannot reset you (by design). This is why GOLIVE.md requires a second System Administrator before launch. If it happens anyway, the fix is a direct change in the Neon SQL editor: the developer will give the exact statements for the table names in your database (listing them first: `select table_name from information_schema.tables where table_schema = 'public' order by 1;`). Do not improvise SQL on the live database; restore from a backup first if unsure.

## 9. Deploy order for a change that includes a migration

1. Confirm last night's backup exists (and the freshness check is green).
2. Run `npm run db:migrate` against production.
3. Merge to `main` so Netlify deploys. Each production deploy costs 15 of the 300 monthly Netlify credits, so merge in batches.
4. Write migrations so the **previous** version of the site still works with the new database (add columns and tables; remove things in a later release). That is what makes rollback (section 7) safe.

## 10. If a secret leaks

| What leaked               | Do this                                                                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backup bucket write key   | Cloudflare: delete the token, create a new one, update the two GitHub secrets, run the workflows by hand                                                                                  |
| File bucket read-only key | Delete it, create a new one, update the two secrets                                                                                                                                       |
| Neon connection string    | Neon: reset the password, update `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in Netlify and GitHub, redeploy                                                                               |
| Backup private key (age)  | Treat every backup as readable by others. Generate a new key pair, replace the public key secret, re-encrypt the backups you keep, and tell the board (members' personal data is in them) |
| Netlify or app secrets    | Rotate in the service, update Netlify, redeploy; sign everyone out by changing `BETTER_AUTH_SECRET` if sessions might be forged                                                           |
| A member's password       | The member resets it (forgot password); an administrator can deactivate the account meanwhile                                                                                             |

## 11. Restore test log

| Date | Backup file | Key holder who opened it | Result | Notes |
| ---- | ----------- | ------------------------ | ------ | ----- |
|      |             |                          |        |       |
