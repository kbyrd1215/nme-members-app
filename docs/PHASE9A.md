# Phase 9a: sponsors

## Steps

1. Unzip over the project (replaces the files listed below).
2. `npm run db:generate`, then open the new SQL file: it must create only `sponsor` and `content_image_upload` (and the index `sponsor_position_idx`). Then `npm run db:migrate`.
3. **`npm run db:seed`** (adds the permission `sponsor.manage`, 27 in all, and gives it to the Content Editor role; System Administrator holds it automatically).
4. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
5. Run the checklist below. You need a System Administrator, a Content Editor (give a test member that role) and a General Member. File upload needs the R2 settings already used for race photographs.

## Checklist

| #    | Test                                                                                                                                                        | Expected                                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| T295 | Run the migration; open /admin/sponsors as System Administrator and as a Content Editor                                                                     | Opens for both; the list is empty                                                                                         |
| T296 | Open /admin/sponsors as a General Member (including by typing the address)                                                                                  | Refused                                                                                                                   |
| T297 | Add a sponsor with name only                                                                                                                                | Saved; appears at the end of the list; shows on /sponsors with no logo                                                    |
| T298 | Add sponsors with a name of 101 characters, a description of 1,001 characters, notes of 501 characters, a website of http://… and a website of javascript:… | Each refused with a clear message                                                                                         |
| T299 | Add a sponsor with a valid https website                                                                                                                    | Link shows and opens in a new tab                                                                                         |
| T300 | Upload a PNG logo with transparency                                                                                                                         | Logo shows on the card and detail page with the page background visible through it                                        |
| T301 | Upload a 5 MB, 4,000-pixel PNG                                                                                                                              | Reduced in the browser to at most 600 pixels and 500 KB and accepted                                                      |
| T302 | Try to upload a text file renamed .png (and by hand to the ticket address)                                                                                  | Refused                                                                                                                   |
| T303 | Replace the logo; remove the logo                                                                                                                           | Old file no longer used; card shows the name without a picture                                                            |
| T304 | Move a sponsor up and down; move the first up and the last down                                                                                             | Order changes on both screens; the ends do nothing harmful                                                                |
| T305 | Hide a sponsor                                                                                                                                              | Gone from /sponsors and its detail address now looks like a missing page; still listed (marked Hidden) for administrators |
| T306 | Show it again                                                                                                                                               | Returns in its old place                                                                                                  |
| T307 | Open the sponsor detail page                                                                                                                                | Logo, name, full description and website; no notes and no contact section                                                 |
| T308 | Edit internal notes                                                                                                                                         | Never visible to a General Member anywhere                                                                                |
| T309 | Delete a sponsor                                                                                                                                            | Asks to confirm; removed everywhere                                                                                       |
| T310 | Send an administration action by hand as a General Member                                                                                                   | Refused                                                                                                                   |
| T311 | Check the audit viewer for every sponsor action                                                                                                             | Each action present with ids, never names, notes or addresses                                                             |
| T312 | Keyboard only: add a sponsor, move it and hide it                                                                                                           | Possible; labels read correctly in a screen reader                                                                        |
| T313 | Two administrators move different sponsors at the same moment                                                                                               | No duplicate positions; both moves kept                                                                                   |
| T314 | Page times: /sponsors with 12 sponsors, /admin/sponsors; cold start                                                                                         | Recorded in the performance record                                                                                        |

## Notes for testing

- A sponsor with no logo shows its name only. A card's logo has empty alternative text because the sponsor's name is the card's heading; the detail page gives the logo the sponsor's name as alternative text.
- Order uses plain numbers 1, 2, 3 and every move renumbers all sponsors, so there is no unique index on position (the design said unique; this is safer for two administrators moving at once, T313).
- The website address uses the same check as the race website field: https only, up to 500 characters.
- Members cannot reach /sponsors without the Club Sponsors section; the left menu already links to it.
- Audit actions added: sponsor.created, sponsor.edited (field names only), sponsor.hidden, sponsor.shown, sponsor.moved, sponsor.deleted, sponsor.logo_set, sponsor.logo_removed.
- Shortcuts for Club sponsors and Sponsor administration arrive in 9c, as designed.

## New files

`src/lib/sponsors/{limits,logo-resize}.ts`; `src/lib/server/sponsors/{rules,rules.test,forms,service,logo,visible}.ts`; `src/lib/ui/{SponsorForm,LogoUploader}.svelte`, `src/lib/ui/sponsors.css`; `src/routes/admin/sponsors/**`; `src/routes/sponsors/**`.

## Changed files

`src/lib/server/db/identity-schema.ts` (sponsor, content_image_upload), `authz/seed-data.ts` and `seed-data.test.ts` (27 permissions), `authz/admin-area.ts` and test, `routes/admin/+layout.server.ts` and `+layout.svelte` (Sponsors link), `src/lib/server/guards.test.ts`.
