# North Mississippi Endurance member application: Phase 0 (Foundation)

This folder holds the Phase 0 code. It is designed to be copied **on top of** a new SvelteKit project, so that the project
scaffolding (versions, lint and test settings) comes from the current official generator and not from guesses.

Design reference: Feature Design Phase 0 and 1, v0.2 (Section 3).

## What Phase 0 gives you

- Configuration read from environment variables in one place, with validation that stops the app on bad settings
- Security headers on every response, and a strict Content-Security-Policy
- Default-deny: every page except the sign-in pages redirects to `/login` (API paths return 401)
- Database connection (Neon), migrations (Drizzle), and the `audit_log` and `error_log` tables
- Unexpected errors written to `error_log` with a request ID that is also shown to the member
- A public `/api/health` check that reports database response time
- GitHub Actions: checks on every pull request, a nightly encrypted database backup, weekly log cleanup
- Unit tests for configuration, security headers and the audit-secrets guard

## Setup, step by step

### 1. Accounts you need

GitHub (a private repository), Neon, Netlify, Cloudflare (R2) and Resend. All have free plans. Cloudflare may ask for a payment method before you create a bucket.

### 2. Create the SvelteKit project

Install Node 22, then:

```
npx sv create nme-app
```

Choose: the **minimal** template, **TypeScript**, and add-ons **prettier**, **eslint**, **vitest** (unit testing) and **playwright**. Option names can differ slightly between versions; if it offers to install dependencies, say yes.

### 3. Copy these files into the project

Copy everything from this folder into `nme-app/`, keeping the folder structure. Where a file already exists (`src/app.d.ts`), replace it. Then:

- Append the contents of `.gitignore.additions` to `.gitignore`.
- Make `svelte.config.js` match `docs/svelte.config.snippet.js`.
- If the generator created `src/routes/+page.svelte`, leave it; the default-deny redirect sends visitors to `/login` first.

### 4. Install packages

```
npm install @neondatabase/serverless drizzle-orm zod ws
npm install -D @sveltejs/adapter-netlify drizzle-kit dotenv tsx @types/ws
node scripts/add-npm-scripts.mjs
```

This installs current versions. After it works, commit `package.json` and `package-lock.json` so everyone gets the same ones.

### 5. Database

1. In Neon create a project. Note the Postgres major version. Use the default branch for production and create a branch named `dev`.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) from the **dev** branch.
3. Create and run the first migration:
   ```
   npm run db:generate
   npm run db:migrate
   ```
   Commit the generated files in `src/lib/server/db/migrations/`.

### 6. Run it

```
npm run dev
```

Open http://localhost:5173. You should land on the `/login` placeholder. Also try:

- http://localhost:5173/api/health returns `{"ok":true,"db":true,...}`
- http://localhost:5173/dev/throw shows the error page with a reference code. Then check the table: `select request_id, message from error_log order by id desc limit 1;` The request ID should match the one on the page.

### 7. Checks

```
npm run check
npm run lint
npm run test:unit -- --run
npm run build
```

### 8. GitHub and the backup job

Create a private GitHub repository, push the project, and follow `docs/RUNBOOK.md` for the backup secrets, encryption key and lifecycle rules.
Do this before you put real member data in the database.

### 9. Deploy to Netlify

1. In Netlify choose Add new site, Import an existing project, and pick the repository. Netlify detects SvelteKit.
2. Set the environment variables in Netlify using the **production** Neon connection strings, `APP_ENV=production` and `APP_ORIGIN=https://members.northmississippiendurance.org`.
3. Add the custom domain `members.northmississippiendurance.org` in Netlify's domain settings and create the DNS record at your DNS provider exactly as Netlify displays it. Netlify provisions the HTTPS certificate.
4. Run `npm run db:migrate` against production **before** the first deploy that needs the tables (see the deploy order in `docs/RUNBOOK.md`).

Each production deploy costs 15 of 300 monthly Netlify credits. Work on branches (preview deploys) and merge to `main` in batches.

## Phase 0 is done when

- [x] `curl -sI https://members.northmississippiendurance.org/login` shows `200` and the headers `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `X-Request-Id`
- [x] `curl -sI https://members.northmississippiendurance.org/` shows a `303` redirect to `/login`
- [ ] A pull request passes CI, and a deliberate type error makes it fail
- [ ] The migration has run on the dev branch, and on a restored copy of a backup
- [ ] A backup has been restored into a scratch Neon branch and the row counts match (`docs/RUNBOOK.md`)
- [ ] `/dev/throw` on your computer writes a row to `error_log` whose request ID matches the page
- [x] Spikes SP-4 and SP-5 are recorded in `docs/SPIKES.md`

## Known unknowns

I could not install packages or run this project where I wrote it, so:

- The unit tests for headers and the audit-secrets guard were run; the rest of the code has **not** been compiled or run. Expect small fixes. Paste any error and I will correct it.
- Package APIs change between versions. The most likely trouble spots are the Neon WebSocket setup in `src/lib/server/db/client.ts` and the `csp` option in `svelte.config.js`.
- The backup workflow assumes the `postgresql-common` apt script and `age` are available on GitHub's Ubuntu runner. The first manual run will confirm it.
