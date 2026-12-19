# Security review (Phase 10a)

Reviewed: December 18, 2026, by reading the source of every route, form action, server module, migration, workflow and the Phase 0 configuration (about 330 files), against the OWASP Top 10 headings. I could not reach the live site, so items that need it are marked **Live** and are checks for you (T359 to T378 in `docs/PHASE10A.md`).

Status words: **Pass** (checked, nothing to change), **Fixed** (changed in this step), **Accepted** (a known, small risk, with the reason), **Live** (needs a check on the running site).

## Summary of findings

| # | Severity | Finding | Status |
|---|---|---|---|
| F-01 | Low | The hook matched section, public and two-factor rules on the raw text of the address. SvelteKit decodes the address before choosing a route, so an address such as `/%66orum` reaches the Forum page but does not start with `/forum` as text, so layer one (the hook) did not refuse a member without the section. Layer two (the page's own `requireSection`) still did. | **Fixed**: `authz/path.ts` (`routingPath`) decodes the address the way SvelteKit does and the hook uses it; a test keeps it so. |
| F-02 | Low | Forgot password: an active member's address took longer to answer than an unknown one (the email is sent while the page waits), so timing could reveal who is a member. | **Fixed**: every answer now waits until 1.5 seconds have passed. The message was already identical. |
| F-03 | Info | Expired upload tickets (photo, document, race photo, content image) were deleted only when the same member started another upload, so a few rows could stay. They hold ids and file keys, no files. | **Fixed**: the weekly maintenance job now deletes tickets expired for more than a day. |
| F-04 | Info | `style-src` keeps `'unsafe-inline'` because Svelte adds small inline styles. Scripts, the dangerous part, use nonces and hashes and have no `'unsafe-inline'`. | **Accepted** (P10-12). A test checks scripts stay locked down. |
| F-05 | Info | Uploaded documents are not scanned for viruses. Only members holding a document permission can upload; only PDF, Word and Excel are accepted; the extension and first bytes must match; files are served from the file storage address, not this site; downloads are attachments (in-browser view is for PDF only). | **Accepted**. Revisit if upload rights are ever widened. |
| F-06 | Info | Sign out (`POST /logout`) does not use `isSameOrigin`. It only ends the caller's own session, and SvelteKit's cross-site form check already refuses a cross-site form post. | **Accepted**; on the reviewed list in `site-guards.test.ts`. |
| F-07 | Info | The audit log records email addresses (member created and deleted), role and classification names, and an administrator's exception reason. These are by design (REQ-PERM-011, REQ-PERM-012; a deleted member's id would otherwise mean nothing). Every other module is held to "ids, kinds and field names only" by a site-wide test. | **Accepted**; the reviewed modules are `access/`, `members/` and `auth/`. |
| F-08 | Info | The trusted client address (used for lockout) comes from `x-nf-client-connection-ip` only when `APP_ENV=production`; otherwise `x-forwarded-for`, which a client can set. If production were ever started with another `APP_ENV`, lockout counting could be dodged and HSTS would be missing. | **Live**: the header scan (T359) shows HSTS only in production, which proves the setting. |
| F-09 | Info | `/dev` is on the hook's public list. The only route under it answers 404 unless `APP_ENV=development`. | **Pass**, now enforced by a test. |
| F-10 | Info | One `sql.raw` (documents `currentOf`) builds a column name. It is called only with four fixed literals. | **Pass**. |
| F-11 | Info | `npm audit` reports 4 moderate entries, all from one old esbuild (GHSA-67mh-4wv8-2f99, fixed in esbuild 0.25.0) pulled in by `drizzle-kit` through `@esbuild-kit/esm-loader`. The flaw is in esbuild's development server; `drizzle-kit` is a development tool run on the developer's computer and is not part of the deployed site. The automatic fix would install `drizzle-kit@0.18.1`, a breaking downgrade. | **Accepted** (December 18, 2026). Re-run `npm audit` after each `drizzle-kit` update; do not run `npm audit fix --force`. |

## Checklist results

| Area | Result |
|---|---|
| Broken access control | **Pass.** All 89 route files are guarded or on the nine-item public list (now a test). Hook layer one plus page layer two; permissions read from the database on every request; hidden, draft, removed and retired items answer "not found"; the member id always comes from the session. F-01 fixed. |
| Injection and XSS | **Pass.** No `{@html}`, `innerHTML` or `document.write` anywhere (now a test). Queries use bound values. The article parser never produces HTML. Email templates escape every value. |
| CSRF | **Pass.** SvelteKit's form origin check; every JSON endpoint also uses `isSameOrigin` (now a test); F-06 noted. |
| Authentication | **Pass.** Better Auth's own routes are not mounted; own lockout counters (5 failures, 15 minutes); identical sign-in message for unknown address and wrong password; two-factor enforced for administrators and Board Members; reset link 1 hour, invitation 72 hours; passwords at least 12 characters; sessions 14 days with no cookie cache so deactivation is immediate; sessions revoked on password reset. F-02 fixed. Cookie flags: **Live** (T371). |
| Data protection | **Pass in code, Live to confirm.** Files private; signed addresses 60 seconds (documents) and one hour (pictures); upload tickets check size and first bytes on the server; bucket settings and CORS: **Live** (T373). |
| Misconfiguration | **Pass in code, Live to confirm.** Headers: nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy, COOP, HSTS in production; CSP with script nonces and hashes, `object-src 'none'`, `frame-ancestors 'none'`. Errors show a reference number, never a stack trace. Live: T359 to T363. |
| Components | **Pass with one accepted risk (F-11)** after `npm audit` (T377). Better Auth stays pinned at 1.7.29. |
| Logging | **Pass.** `writeAudit` rejects secret-looking keys at run time; a site-wide test rejects free-text keys (F-07). `error_log` is kept 90 days; `audit_log` is never purged. |
| Business-logic abuse | **Pass.** Five open tickets per member; ten photographs per race member (re-checked inside the transaction); size limits checked by the server; counters updated in the same statement; two administrators moving sponsors at once cannot create duplicates (row lock). |

## Data inventory

| Data | Where | Who can see it | Removal |
|---|---|---|---|
| Name, email, classification, status, join date | `member`, `user` | Name, photograph and classification: all active members (P3). Email: the member's own choice. Administrators with `member.view_admin`. | Deactivate (history stays); anonymize display (REQ-USER-009); permanent delete only for a member who never activated |
| Phone, address, social links, contact opt-ins | `member_profile` | The member; others only as the member chooses; private contact card needs `member.view_private_contact` | Opt-ins cleared on deactivation; the member can clear any field |
| Photograph, race photographs, article photographs, sponsor logos | R2 (private) | Members with the matching section, through signed addresses | Owner or manager removes; files deleted afterwards (best effort) |
| Race entries, RSVPs, forum posts, articles | their tables | By section and category rules (one visibility module each) | Owner delete rules per feature; anonymized display |
| Notification read state | `notification_recipient` | Never shown to administrators except as counts | With the member |
| Sign-in failures and IP addresses | lockout counters, `audit_log`, `security_event` | Administrators with `audit.view` | Counters expire; `audit_log` is kept |
| Errors | `error_log` | System administrators | Purged after 90 days |
| Backups | R2 backup bucket, encrypted (age) | Holders of the private key | 30 daily and 12 monthly copies |

## Accepted risks needing your approval

F-04, F-05, F-06, F-07 and F-11 above (F-11 approved December 18, 2026). Approve them by telling me, or ask for a change.
