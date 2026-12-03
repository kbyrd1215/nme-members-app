# Spikes

Short experiments that confirm facts before the design relies on them. Record each result in the table at the bottom.
SP-4 and SP-5 belong to Phase 0 because they test the hosting, database and email setup. SP-1 to SP-3 test Better Auth, so they are done at the start of Phase 1, before its code is written.

## SP-4: Neon wake-up time from a Netlify function

1. Deploy the Phase 0 app to Netlify with production environment variables.
2. Wait at least 10 minutes without visiting the site (Neon scales to zero after 5 minutes idle).
3. Open `https://members.northmississippiendurance.org/api/health` and note `dbMs`. This is the cold figure.
4. Reload three times. Note the `dbMs` values. These are the warm figures.
5. Repeat the cold test two more times on different days or hours.

Acceptable: cold under about 2 seconds. If it is slower, tell me and we will look at options.

## SP-5: Email reaches inboxes

1. In Resend, add the domain `mail.northmississippiendurance.org`. Resend shows DNS records (SPF and DKIM). Add them at your DNS provider exactly as shown and wait for Resend to show them verified.
2. Add a DMARC record: a TXT record named `_dmarc.mail` with the value `v=DMARC1; p=none; rua=mailto:YOUR-EMAIL-ADDRESS`.
3. From the Resend dashboard send a test message to addresses at Gmail, Outlook.com and iCloud.
4. For each, check it arrived in the inbox and not spam, then open "Show original" or "View message source" and confirm `spf=pass`, `dkim=pass` and `dmarc=pass`.

## SP-1 to SP-3: Better Auth (start of Phase 1)

- **SP-1:** Better Auth with the SvelteKit adapter, Drizzle, the admin plugin and the two-factor plugin works on Netlify, including cookies.
- **SP-2:** What is the supported way to set a first password for an account created without one, and can the reset-link lifetime be set separately from the invitation?
- **SP-3:** Does the rate limiter support database storage, and which Netlify header carries the real client IP?

I will write the exact steps for these when Phase 1 begins.

## Results

| Spike | Date    | Result | Decision or follow-up |
| ----- | ------- | ------ | --------------------- |
| SP-4  | 12/3/26 | ok     |                       |
| SP-5  | 12/3/26 | ok     |                       |
| SP-1  |         |        |                       |
| SP-2  |         |        |                       |
| SP-3  |         |        |                       |
