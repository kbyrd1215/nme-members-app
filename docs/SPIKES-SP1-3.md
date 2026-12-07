# Spikes SP-1 to SP-3 (Better Auth on SvelteKit 3)

Purpose: learn, in about an hour, exactly how Better Auth behaves before Phase 1 code is written.
Everything here is throwaway. Delete it afterwards (step 7).

## 0. Prerequisites

- Phase 0 project running; Neon branch you can throw away (create a branch `spike` in the Neon console and point `.env` DATABASE_URL / DATABASE_URL_UNPOOLED at it for this spike).
- `.env`: `APP_ENV=development`, `APP_ORIGIN=http://localhost:5173`, `BETTER_AUTH_SECRET` (32+ chars).

## 1. Install

    npm install better-auth

(Check the version npm installs and write it down for SPIKES.md.)

## 2. Copy the spike files over your project (same relative paths)

- `src/lib/server/auth/spike-auth.ts`
- `src/routes/dev/spike/+server.ts`
- `src/routes/api/auth/[...all]/+server.ts`
- `scripts/totp.mjs`, `scripts/spike.mjs`

In `src/hooks.server.ts` add `'/api/auth'` to PUBLIC_ROOTS for now, otherwise the sign-in calls get a 401.

## 3. Generate the Better Auth tables

    npx auth@latest generate

When asked, point it at `src/lib/server/auth/spike-auth.ts` and write the Drizzle schema to `src/lib/server/db/auth-schema.ts`. Open the file and confirm it contains user, session, account, verification, twoFactor and rateLimit tables. Then:
npm run db:generate
npm run db:migrate
(Your existing `schema.ts` and the new `auth-schema.ts` must both be in drizzle.config.ts `schema`. Use an array or a folder glob if it names only one file. The spike code imports `* as schema` from schema.ts only for the adapter; if the adapter complains that tables are missing, change that import to also spread in `auth-schema`.)

## 4. Run

    npm run dev          # terminal 1
    node scripts/spike.mjs     # terminal 2

Paste the whole output back to me, plus any red error from terminal 1.

## 5. SP-3 on Netlify (real client IP header)

- Commit the spike files on a branch and push, so Netlify builds a deploy preview (this costs credits; one preview is fine).
- Netlify env for that preview: the same variables plus `SPIKE_HEADERS=1`.
- Open `https://<preview-url>/dev/spike?action=headers` in a browser, copy the JSON, and **remove or mask your own public IP before pasting it if you prefer, but tell me which header holds it.** I need to know which of `x-nf-client-connection-ip`, `x-forwarded-for`, `client-ip` or others appear and what each contains.
- Then delete the deploy preview/branch.

## 6. What I will do with the results

- SP-1 decides how the invitation and welcome flow sets the first password.
- SP-2 decides how 2FA enforcement and admin 2FA reset are coded, and whether to rely on or switch off Better Auth's own 2FA lockout.
- SP-3 decides the rate-limit storage and the trusted IP header setting.

## 7. Clean up

Delete the three spike source files and the two scripts (the generated `auth-schema.ts` and migration are kept; Phase 1 uses them). Remove `'/api/auth'` from PUBLIC_ROOTS only if I tell you to; Phase 1 changes hooks anyway. Delete the Neon `spike` branch.
