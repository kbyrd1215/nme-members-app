# Runbook: backups and restores

## One-time backup setup

1. **Create the encryption key pair** on your own computer (install `age` first):
   ```
   age-keygen -o nme-backup-key.txt
   ```
   It prints a public key beginning `age1...`. Put the **public** key in the GitHub secret `AGE_PUBLIC_KEY`.
   **Use a standard key, not a post-quantum one.** A standard public key starts with `age1` followed by letters and digits and is about 62 characters long. A post-quantum key starts with `age1pq1` and is much longer. Newer versions of `age-keygen` can make post-quantum keys (check `age-keygen -h`; do not use a `-pq` option). GitHub's runner has an older `age` that cannot use them, and the backup fails with `age-plugin-pq: executable file not found`. If your key starts with `age1pq1`, generate a new one without that option and replace the secret.
   Store `nme-backup-key.txt` (the private key) in your password manager and a second safe place.
   **Without it the backups cannot be opened. Never commit it and never put it in GitHub.**
2. **Create a separate R2 bucket** for backups (not the file bucket) and an R2 API token limited to that bucket with object read and write.
3. **Add lifecycle rules** to the bucket in the Cloudflare dashboard: delete objects under `daily/` after 30 days and under `monthly/` after 365 days. (The dashboard wording may differ slightly.)
4. **Add GitHub repository secrets:** `DATABASE_URL_UNPOOLED` (production Neon direct string), `AGE_PUBLIC_KEY`, `R2_ACCOUNT_ID`, `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`, `R2_BACKUP_BUCKET`.
5. **Add a repository variable** `PG_MAJOR` equal to the Postgres major version shown in your Neon project (the workflow defaults to 17). `pg_dump` must match the server's major version.
6. In GitHub, Settings, Notifications, make sure failed workflow runs email you.
7. Run the workflow once by hand (Actions, Nightly database backup, Run workflow) and confirm a file appears under `daily/`.

## Monthly check

GitHub can delay or skip scheduled runs. On the first of each month, open the backup bucket and confirm there is a `daily/` file for each of the last several days.

## Restore test (before launch, then every 6 months)

1. In Neon, create a scratch branch from production (or a new project) and copy its direct connection string to `SCRATCH_URL`.
2. Download and decrypt the latest backup:
   ```
   aws s3 cp s3://BUCKET/daily/nme-YYYY-MM-DD.dump.age . --endpoint-url https://ACCOUNT_ID.r2.cloudflarestorage.com
   age -d -i nme-backup-key.txt -o nme.dump nme-YYYY-MM-DD.dump.age
   ```
3. Restore (use a `pg_restore` of the same major version as the server):
   ```
   pg_restore --no-owner --no-privileges --clean --if-exists --dbname "$SCRATCH_URL" nme.dump
   ```
4. Run this query on both production and the scratch copy. The row counts must match:
   ```sql
   select table_name,
          (xpath('/row/c/text()',
                 query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text::int as row_count
   from information_schema.tables
   where table_schema = 'public' and table_type = 'BASE TABLE'
   order by 1;
   ```
5. Delete the scratch branch and the downloaded `.dump` and `.age` files.
6. Write the date and result in the table below.

| Date | Backup file | Result | Notes |
| ---- | ----------- | ------ | ----- |
|      |             |        |       |

## Deploy order for a change that includes a migration

1. Confirm last night's backup exists.
2. Run `npm run db:migrate` against production.
3. Merge to `main` so Netlify deploys. Each production deploy costs 15 of the 300 monthly Netlify credits, so merge in batches.
