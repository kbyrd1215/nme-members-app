# Phase 1: Accounts, sign-in and two-factor

This package adds member accounts, invitations, sign-in, two-factor, password reset, deactivation, anonymous display and the administrator member screens. It was written from the results of spikes SP-1 to SP-3 (see docs/SPIKES.md).

**Honest status:** the pure logic (password rules, lockout window, display names, role rules, tokens, email text, route-guard structure) was run in a test harness. The screens, the database code and the Better Auth calls have **not** been run. They need your first run to prove them. Expect small fixes; send me the error text.

## 1. Remove the spike files

Delete these (Phase 1 replaces them, and the spike `api/auth` route would expose Better Auth directly):

- `src/lib/server/auth/spike-auth.ts`
- `src/routes/dev/spike/` (the whole folder)
- `src/routes/api/auth/` (the whole folder)
- `scripts/spike.mjs`, `scripts/totp.mjs`

Keep `src/lib/server/db/auth-schema.ts` and `scripts/auth-cli.ts`. Keep `src/routes/dev/throw/`.

## 2. Copy the package over your project

Unzip `nme-app-phase1.zip` into the project root, allowing overwrite. These existing files are **replaced**:
`src/hooks.server.ts`, `src/app.d.ts`, `src/lib/server/auth/session.ts`, `src/routes/login/+page.svelte`, `src/routes/+layout.svelte`, `src/routes/+page.svelte`, `docs/SPIKES.md`.
If you had added anything of your own to `src/routes/+layout.svelte` or `src/routes/+page.svelte` (the generator's defaults), merge it back by hand.

## 3. Install and wire up

    npm install qrcode
    npm install -D @types/qrcode
    node scripts/add-npm-scripts-phase1.mjs

Two small edits to existing files:

**drizzle.config.ts**: replace the `schema:` line with
schema: ['./src/lib/server/db/schema.ts', './src/lib/server/db/auth-schema.ts', './src/lib/server/db/identity-schema.ts'],

**src/lib/server/db/client.ts**: you already merge `auth-schema` into the schema passed to `drizzle(...)`. Add the new file to that merge. For example:
import * as identitySchema from './identity-schema.js';
const schema = { ...appSchema, ...authSchema, ...identitySchema };
(Use whatever names your file already uses for the other two.)

## 4. Environment

In `.env` set `BETTER_AUTH_SECRET` (32 or more random characters; for example run `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`). Leave `RESEND_API_KEY` and `MAIL_FROM` empty for local work: emails are then printed in the terminal, links included. In Netlify set `BETTER_AUTH_SECRET` (a different value), `RESEND_API_KEY` and `MAIL_FROM` (for example `North Mississippi Endurance <no-reply@mail.northmississippiendurance.org>`).

## 5. Create the tables and the first administrator

    npm run db:generate
    npm run db:migrate
    npm run db:seed
    npm run admin:bootstrap -- --email you@example.org --first Your --last Name

Open the link it prints, choose a password, sign in, and set up two-factor when asked. Use the migrate step on a Neon **branch** first if you want a rehearsal. Remember the design needs at least two System Administrators: create the second from Admin, Members, New member with the System Administrator role.

## 6. Check and run

    npm run format
    npm run check
    npm run lint
    npx vitest run --project server
    npm run dev

For the Playwright smoke tests run `npx playwright test e2e/phase1-smoke.test.ts` with the dev server running (check that your `playwright.config.ts` has a `webServer` entry or start `npm run dev` first).

## 7. Manual test checklist (T1 to T19)

| #   | Do this                                                                                                                                                                                     | Expect                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| T1  | Signed out, open `/`, `/admin/members`                                                                                                                                                      | Sent to `/login` (smoke test)                                                                                         |
| T2  | Look for a register page                                                                                                                                                                    | None exists (smoke test)                                                                                              |
| T3  | As a member without `member.create`, POST to `/admin/members/new` (browser dev tools, replay the form)                                                                                      | 403                                                                                                                   |
| T4  | Create a member; open the link, set password. Reuse the link; resend an invitation then use the old link; change one character; (to test expiry, set `expires_at` in the table to the past) | Works once; every other case shows "This link is not valid"                                                           |
| T5  | In Neon, look at `account_invitation`                                                                                                                                                       | Only `token_hash`, no token                                                                                           |
| T6  | Wrong password vs unknown email                                                                                                                                                             | Same message (smoke test)                                                                                             |
| T7  | Six wrong passwords for one email within 15 minutes                                                                                                                                         | Sixth says sign-in is paused; rows in `security_event`; lockout email shown in terminal; works again after 15 minutes |
| T8  | Sign in as a Board Member or administrator without 2FA, then open `/` and `/admin/members`                                                                                                  | Sent to `/account/security/2fa-setup` every time; `/logout` still works                                               |
| T9  | While a general member is signed in, grant them the User Administrator role from another browser                                                                                            | Their next click goes to 2FA setup                                                                                    |
| T10 | Use a backup code, then the same code again                                                                                                                                                 | Works once, then "not correct"                                                                                        |
| T11 | As a System Administrator open your own record                                                                                                                                              | No "Reset two-factor" button; calling the action directly says no                                                     |
| T12 | Deactivate a signed-in member from another browser                                                                                                                                          | Their next click goes to `/login`                                                                                     |
| T13 | Deactivated member and an invited member use "Forgot password"                                                                                                                              | Same confirmation message, no email in the terminal                                                                   |
| T14 | Show a member as anonymous; view from a general member account (Phase 4 adds directory pages; for now check the unit test)                                                                  | `displayName` gives "Anonymous member"; the admin list still shows the real name                                      |
| T15 | Delete a member who has signed in                                                                                                                                                           | Refused with the explanation; delete works for a never-activated member                                               |
| T16 | After each admin action look at `audit_log`                                                                                                                                                 | Exactly one new row per action, no secrets                                                                            |
| T17 | Response headers (smoke test); HTTPS redirect on Netlify                                                                                                                                    | Present                                                                                                               |
| T18 | Restore a backup into a scratch Neon branch and compare row counts                                                                                                                          | Counts match (run after Phase 1 data exists)                                                                          |
| T19 | Keyboard only and a screen reader on login, welcome and 2FA setup                                                                                                                           | Everything reachable and labelled; contrast checked by the design (teal 5.3:1)                                        |

## 8. Things I could not verify (tell me what you see)

1. The type check (`npm run check`) may report type errors that my syntax check could not see. Send them all at once.
2. `guard()` is generic over the request event; if SvelteKit's `Actions` type complains, paste the message.
3. I call Better Auth's server API (`signInEmail`, `verifyTOTP`, `verifyBackupCode`, `enableTwoFactor`, `disableTwoFactor`, `generateBackupCodes`, `changePassword`, `revokeOtherSessions`, `resetPassword`, `requestPasswordReset`, `signOut`) from form actions, with the session cookie handled by the `sveltekitCookies` plugin. The spikes tested the HTTP routes, not these direct calls.
4. A deactivated member who enters the right password sees "This account is deactivated"; this relies on the library returning the banned error code after the password check.
5. Sign-in does not show a separate "signed out" step for the pending 2FA cookie; it expires after 10 minutes.

## 9. Design decisions made while building (tell me if you disagree)

- **Better Auth's HTTP routes are not mounted.** All sign-in, reset and 2FA steps go through our own form actions, so lockout, audit and account-status checks cannot be bypassed. A test fails if `src/routes/api/auth` ever appears.
- **Lockout counts password failures and wrong 2FA codes together** per email (5 in 15 minutes), plus 20 per address. Wrong codes count only when a real sign-in challenge exists.
- **A member can change their own password and 2FA** from Account security (the design listed this route); wrong current-password attempts count toward the lockout.
- **Role changes:** you cannot change your own roles, and you can only grant or remove a role whose permissions you already hold, so a User Administrator cannot create a System Administrator.
- **Delete** is allowed only for members who never activated their account. Later phases extend `memberHasHistory()`.
- The password list is a short built-in list of common long passwords plus club-name words, not the full breached-password lists.
