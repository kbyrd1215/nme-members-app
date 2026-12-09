# Phase 3b — Profile photographs

Photographs are stored in a **private** Cloudflare R2 bucket. Members upload straight from their browser using a short-lived signed address; the server then checks the file itself. Photos are shown through one-hour signed addresses, and only to viewers who are allowed to see that member.

## A. Cloudflare setup (one time)

1. **Create the bucket.** Cloudflare dashboard → R2 Object Storage → Create bucket. Name it (e.g. `nme-files`). Leave public access OFF (do not enable the r2.dev address or a custom domain).
2. **Account ID.** On the R2 overview page, copy your Account ID. Your endpoint is `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
3. **API token.** R2 overview → Manage (next to API Tokens) → Create Account API token. Permission: **Object Read & Write**. Under "Specify bucket(s)" choose only your bucket. Create, then copy the **Access Key ID** and **Secret Access Key** immediately (the secret is shown once).
4. **CORS.** Bucket → Settings → CORS Policy → Add CORS policy → JSON tab, paste, Save:

```json
[
	{
		"AllowedOrigins": ["https://members.northmississippiendurance.org", "http://localhost:5173"],
		"AllowedMethods": ["GET", "PUT"],
		"AllowedHeaders": ["Content-Type"],
		"ExposeHeaders": [],
		"MaxAgeSeconds": 3600
	}
]
```

5. **Lifecycle rule (cleans abandoned uploads).** Bucket → Settings → Object Lifecycle Rules → Add rule. Prefix `pending/`, delete objects after **1 day**. Save. (Cloudflare removes expired objects within about 24 hours after that, so cleanup can take up to ~2 days.)

## B. Environment variables

Put these in `.env` locally and in Netlify (Site configuration → Environment variables):

```
R2_ACCOUNT_ID=<your account id>
R2_ACCESS_KEY_ID=<access key id>
R2_SECRET_ACCESS_KEY=<secret access key>
R2_BUCKET_FILES=<bucket name>
```

(The name is `R2_BUCKET_FILES`; the Phase 3 design document says `R2_BUCKET` in error.) If any of the four is missing, the photo card says upload is not set up and everything else still works.

## C. Code steps

1. Unzip over the project (files listed in the zip notes), then `npm install aws4fetch`.
2. **CSP** in `vite.config.ts` → `sveltekit({ csp: { directives: ... } })`. Add the R2 address to two lists (use your real Account ID, or the wildcard shown):
   - `'img-src': ['self', 'data:', 'blob:', 'https://<ACCOUNT_ID>.r2.cloudflarestorage.com']`
   - `'connect-src': ['self', 'https://<ACCOUNT_ID>.r2.cloudflarestorage.com']`
     The exact account address is tighter than `https://*.r2.cloudflarestorage.com`; prefer it.
3. `npm run db:generate` (adds `photo_key`, `photo_updated_at` and the `photo_upload` table), review the SQL, then `npm run db:migrate`. No new seed data.
4. `npm run check`, `npm run lint` (after `npx prettier --write .`), `npm test`.

## D. How it behaves

- The browser crops to a centred square, shrinks to at most 512 px and re-encodes as JPEG (this also removes camera location data), then asks `/profile/photo/ticket` for a ticket. The ticket is valid 10 minutes, locked to `image/jpeg`; each member may hold at most 5 open tickets.
- `/profile/photo/confirm` checks the real size (≤ 2 MB) and the JPEG file signature on the server. On failure the object is deleted. On success it is copied to a random `photos/<uuid>` key, the temporary and previous objects are deleted, and the audit log records `profile.photo_set`.
- Both endpoints require sign-in, require a matching `Origin`, and use the member id from the session only.
- The page never receives the storage key, only a one-hour signed address, and only when the viewer passes `visibleFields` (inactive or anonymized members show initials).
- Remove: members on `/profile/edit` (audit `profile.photo_removed`); administrators with `member.edit` on the member screen (audit `member.photo_removed_by_admin`).
- The server accepts JPEG only (narrowed from the design's JPEG/PNG/WebP, because the browser converts every choice to JPEG first).

## E. Checklist

| #   | Test                                                                                                                                           | Expected                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| T54 | Upload a normal JPEG or PNG on `/profile/edit`                                                                                                 | Photo appears on edit page, profile, and directory card; R2 bucket shows one `photos/…` object and no `pending/` object |
| T55 | Choose a non-image (e.g. a .txt or .pdf renamed .jpg)                                                                                          | Friendly error; nothing new in bucket                                                                                   |
| T56 | Upload a very large photo (e.g. 12 MP phone picture)                                                                                           | Accepted (browser shrinks it); stored file well under 2 MB                                                              |
| T57 | Upload a second photo                                                                                                                          | Replaces the first; old `photos/…` object is gone                                                                       |
| T58 | Remove photograph                                                                                                                              | Initials return; object deleted; audit shows `profile.photo_removed`                                                    |
| T59 | Copy a photo address (right-click → copy image address) and open it after more than an hour, and also open it with `?X-Amz-Signature=` altered | Both fail (403)                                                                                                         |
| T60 | About 2 days after any abandoned upload, look in the bucket                                                                                    | `pending/` contains no leftover objects (lifecycle rule)                                                                |
| T61 | Administrator removes another member's photo                                                                                                   | Photo gone; audit `member.photo_removed_by_admin` with actor and target                                                 |
| T62 | Deactivate a member who has a photo                                                                                                            | Directory and their profile show nothing for them; their photo address is never issued                                  |
| T63 | With 24 members shown in the directory, record page time and cold start                                                                        | Note the numbers for the performance record                                                                             |
| T64 | Remove one R2 variable locally and restart                                                                                                     | Photo card says not set up; the rest of the app works                                                                   |
