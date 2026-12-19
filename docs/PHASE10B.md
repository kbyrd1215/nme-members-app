# Phase 10b: accessibility

## Files in this zip

- `src/lib/help.ts` (new): the help address in one place.
- `src/routes/+layout.svelte`: skip link, named main navigation, page content wrapper, "Need help?" footer.
- `src/lib/ui/ui.css`, `calendar.css`, `forum.css`: skip link, help line, target sizes, focus rings, reduced motion, removed-post contrast.
- `src/routes/profile/+page.svelte`, `src/routes/directory/[id]/+page.svelte`, `src/routes/admin/members/[id]/+page.svelte`: "(opens in a new tab)" on member web links.
- `src/lib/a11y-guards.test.ts` (new): 23 structure tests.
- `docs/ACCESSIBILITY_REVIEW.md` (new): findings list; `docs/PHASE10B.md` (this file).

No database change. No new permission. Test count: 23 new.

## Before you start

1. Unzip over the project, then run `npm run check`, `npm run lint`, `npm test`. Send me any output that is not clean.
2. Push and wait for the Netlify deploy to finish before the live checks (last time the 10a checks ran against the old deploy).
3. Install **axe DevTools** (free) in Chrome or Edge. Install **NVDA** (free, nvaccess.org) if you do not have it.

## Checklist

T379 to T394 are in the Phase 10 design, section 10.2. In short, with the page list in section 5.2:

| #    | What to do                                                                                                                                                | Expected                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| T379 | Run axe "Scan all of my page" on each page in the list (about 40 pages; do the signed-in ones while logged in as an administrator so you see admin pages) | No Critical or Serious issues, or tell me each one (page, rule, element)                                           |
| T380 | Keyboard only (Tab, Shift+Tab, Enter, Space, Esc): sign in, use the dashboard, add an RSVP                                                                | Possible; order sensible; focus always visible. The first Tab on a signed-in page shows "Skip to the page content" |
| T381 | Keyboard only: forum reply and new discussion                                                                                                             | Possible                                                                                                           |
| T382 | Keyboard only: create, preview, add a photograph to, publish an article                                                                                   | Possible                                                                                                           |
| T383 | Keyboard only: add a sponsor logo, Move up / Move down                                                                                                    | Possible                                                                                                           |
| T384 | NVDA: login, two-factor, a failed login                                                                                                                   | Fields named; error announced                                                                                      |
| T385 | NVDA: dashboard, News list, an article with a photograph, the calendar month                                                                              | Headings and landmarks sensible; photo description heard                                                           |
| T386 | NVDA: save an article with no title                                                                                                                       | Error announced and tied to the field; entries kept                                                                |
| T387 | NVDA: a saved message, an upload, a removal                                                                                                               | Announced without moving focus                                                                                     |
| T388 | Zoom 200% and a 320-pixel-wide window on five key pages                                                                                                   | No sideways scrolling; nothing hidden                                                                              |
| T389 | Increase text spacing (a text-spacing bookmarklet or extension)                                                                                           | No text cut off                                                                                                    |
| T390 | Tab through a page with the header; focus a field near the top                                                                                            | Never covered                                                                                                      |
| T391 | Small controls (calendar chips, "+N more", Move up, Remove, pager): inspect and check height                                                              | At least 24 px, or enough space                                                                                    |
| T392 | Look for "Need help?" on five pages (login, dashboard, an article, admin, the error page `/nothing-here`)                                                 | Same wording, same place (bottom of page)                                                                          |
| T393 | Contrast of pills, badges, disabled buttons, links on grey (axe or the browser's colour picker)                                                           | 4.5:1 text, 3:1 parts                                                                                              |
| T394 | Read `docs/ACCESSIBILITY_REVIEW.md` after the passes                                                                                                      | Every item fixed, or accepted with a reason you approve                                                            |

Add each finding to the last table in `docs/ACCESSIBILITY_REVIEW.md`, or paste them to me and I will.
