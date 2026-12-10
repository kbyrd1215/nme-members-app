# Phase 4b — Quotes and the member dashboard

The home page ("/") is now the dashboard. Administrators with the new `quote.manage` permission manage quotes under Administration → Quotes, and you can bulk-load quotes from a CSV file with a script (you supply the data).

## A. Steps

1. Unzip over the project.
2. `node scripts/add-npm-scripts-phase4.mjs` (once; adds `npm run quotes:import` to `package.json`).
3. `npm run db:generate` (adds the `quote` table and the `setup_dismissed_at` column on `member_profile`), review the SQL, then `npm run db:migrate`.
4. `npm run db:seed` (adds the permission `quote.manage` and gives it to Content Editor; System Administrator always receives it).
5. `npm run check`, then `npx prettier --write .` and `npm run lint`, then `npm test`.

## B. The dashboard

- **Greeting**, then two columns on a wide screen (stacked on a phone).
- **Main column:** the "Set up your profile" card until the member presses Dismiss (stored on their own profile). Events, discussions and news panels will be added here by Phases 5, 8 and 9. When the card is not showing, the page is a single column, so it never has an empty gap.
- **Side column:** Notifications (unread count and the two most recent, with a link to all), Shortcuts, and a quote near the bottom (one random active quote per page load; the panel is hidden when there are none).
- **Shortcuts** come from one tested table (`src/lib/dashboard/shortcuts.ts`) and are shown only for sections and permissions the member actually holds. They are a convenience: the hook and each page still refuse anyone without access.
- The administration area now opens for anyone holding `member.view_admin`, `notification.send` or `quote.manage` (one list in `authz/admin-area.ts`). A person with only `quote.manage` lands on Quotes.

## C. Quote management

Administration → Quotes: add (text up to 300 characters, author optional up to 100), search text or author, edit, switch on or off, delete (permanent, after a confirmation). Audit actions: `quote.created`, `quote.edited`, `quote.activated`, `quote.deactivated`, `quote.deleted` (the id only, never the text).

## D. Bulk-loading quotes from a file

1. Make a CSV file with a header row and one quote per row, for example (your data, not supplied):

```
text,author
"First quote text, which may contain commas",Author Name
Second quote with no author,
```

Only a `text` column is required; `author` is optional. In Excel use **Save As → CSV UTF-8 (Comma delimited)** so curly quotes and accents survive. 2. Check it without changing anything:
`npm run quotes:import -- "C:\path\to\quotes.csv" --dry-run`
It reports how many rows can be imported, which are skipped as duplicates (same text ignoring case and spacing, either already in the database or repeated in the file), and which are rejected with the row number and reason (empty text, longer than 300 characters, author longer than 100). 3. Import: `npm run quotes:import -- "C:\path\to\quotes.csv"`. Add `--inactive` to load them switched off, then switch them on from the screen. The import runs in one transaction and writes one audit row (`quote.imported`, with the count). 4. It is safe to run again with a corrected file: quotes already stored are skipped.

## E. Checklist

| #   | Test                                                                                               | Expected                                                                                    |
| --- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| T82 | Sign in as a member without `quote.manage` and open `/admin/quotes`                                | 403                                                                                         |
| T83 | Add, edit, switch off, switch on and delete a quote                                                | Each works with a confirmation notice; audit shows the five actions with ids and no text    |
| T84 | Reload the dashboard several times with at least three active quotes                               | Different quotes appear; a switched-off quote never appears                                 |
| T85 | Switch off all quotes                                                                              | The quote panel disappears; no error                                                        |
| T86 | Search quotes by author, and by part of the text                                                   | Only matches are listed; the count line is right                                            |
| T87 | Sign in as a General Member, then as an administrator                                              | Shortcuts differ; none appear for pages the member cannot open                              |
| T88 | As a member who lacks access, type the URL of a shortcut destination (for example `/admin/quotes`) | Still refused (hiding a link is not the protection)                                         |
| T89 | A member who has not dismissed the card signs in                                                   | "Set up your profile" shows; Dismiss removes it, and it stays gone after signing out and in |
| T90 | Dashboard on a phone-width window                                                                  | Sections stack; the quote is near the bottom; unread count readable                         |
| T91 | Dashboard with keyboard only (and a screen reader if you can)                                      | All panels reachable in order; the header link is announced as "Notifications, N unread"    |
| T92 | Sign in normally; sign in with 2FA; sign in with an account that still must set up 2FA             | Lands on the dashboard; the must-set-up account goes to 2FA setup first                     |
| T93 | Dashboard page time and cold start                                                                 | Record for the performance record (it runs four small queries in parallel)                  |
| T94 | Run the import with `--dry-run` on a file with a good row, a blank-text row and a duplicate        | Counts match; nothing changes in the database                                               |
| T95 | Run the real import                                                                                | Quotes appear on the screen, active; audit shows `quote.imported` with the count            |
| T96 | Run the same import again                                                                          | Everything is reported as already present; nothing is added                                 |
| T97 | Content Editor only (no admin role) signs in                                                       | Admin link opens Notifications; Quotes works; Members pages return 403                      |
