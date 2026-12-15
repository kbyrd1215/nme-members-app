# Phase 7b: races, race history, dashboard panel and shortcuts

## Install

1. Unzip over the project (only new and changed files are included).
2. `npm run db:generate`, then open the new SQL file in `drizzle/` and confirm it only creates `race` and `race_entry` (with their indexes, including the lower(name) index) and nothing else.
3. `npm run db:migrate`
4. No seed change is needed (the permissions and race types came with 7a).
5. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`. Report any output.

## New files

- `src/lib/races/rules.ts` (+ test), `src/lib/server/races/{forms,visible}.ts`
- `src/lib/ui/{RaceForm,EntryFields}.svelte`, `src/lib/ui/races.css`
- `src/routes/races/` : list, `new`, `[id]`, `[id]/edit`, `[id]/entries/[memberId]`, `history`

## Changed files (replace yours)

`src/lib/server/db/identity-schema.ts` (adds `race`, `race_entry`), `src/lib/server/races/{rules,rules.test,service}.ts`, `src/lib/server/guards.test.ts`, `src/lib/dashboard/shortcuts.ts` and `.test.ts`, `src/routes/+page.server.ts` and `+page.svelte`, `src/routes/directory/[id]/+page.server.ts` and `+page.svelte`.

## Checklist T199 to T227

| #    | Test                                                                                                          | Expected                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| T199 | As a member without the Races section open /races                                                             | No access page; no Races shortcut                                                                                                 |
| T200 | As a General Member add an upcoming race with a type; try saving without a type and with a retired type       | Saved under Upcoming with its pill; you are prompted to add your entry; no type or a retired type is refused                      |
| T201 | Type a similar name or overlapping dates in the new-race form                                                 | Possible matches are listed with “Join this race instead”                                                                         |
| T202 | Join the race with a distance and a comment                                                                   | Your entry shows on the race page and in the list count                                                                           |
| T203 | As a second member join the same race                                                                         | Two entries; each member edits only their own                                                                                     |
| T204 | Hand-built request to edit or remove another member’s entry as a non-manager                                  | Refused (403)                                                                                                                     |
| T205 | Try to enter a finish time on an upcoming race                                                                | Refused with a clear message; comments and distance are accepted                                                                  |
| T206 | Create a race whose first day is today and one in the past                                                    | Both under Completed; today’s is marked “in progress” if it has a later last day                                                  |
| T207 | Enter a finish time (h, m, s), a result and comments on a completed entry; try 0:00:00, 100 hours and letters | Valid times display as h:mm:ss; invalid ones are refused                                                                          |
| T208 | Edit the race name, type and dates as its creator, then as another member                                     | Allowed for the creator; refused for the other member                                                                             |
| T209 | Leave a race, then join again                                                                                 | Entry removed, then added; no audit rows for either                                                                               |
| T210 | As a manager add another member to a race, edit their entry, then remove it                                   | Each works; the entry shows “Added by”; audit shows the three actions with the manager as actor                                   |
| T211 | As a manager add a deactivated member to a completed race                                                     | Allowed; the entry shows under their name (or anonymously if anonymized)                                                          |
| T212 | Delete as creator a race with another member’s entry; then one with only your entry                           | First refused; second allowed after confirmation                                                                                  |
| T213 | Delete a race as a manager                                                                                    | The confirmation states the number of entries; all are removed; audit shows counts                                                |
| T214 | Filters on Completed: name, race type, member, year, distance; combine two                                    | Only matching races; with a member chosen each row shows their distance, time and result                                          |
| T215 | Open “My history” and another member’s history from their profile                                             | The same list filtered to that member; profile shows “Race history (N)”                                                           |
| T216 | Paging with more than 25 races (use many entries or a seed script)                                            | Pages work; filters are kept                                                                                                      |
| T217 | A race name or comment containing <b>test</b> and a link                                                      | Shown as literal text                                                                                                             |
| T218 | Website without https, and a valid one                                                                        | Refused; valid opens in a new tab                                                                                                 |
| T219 | Anonymize a member and view their entries as another member and as an administrator                           | Others see the anonymous name; administrators see the real name (as elsewhere)                                                    |
| T220 | Retire a race type that has races; look at those races, the filter and a new race                             | The races keep their pill; the filter still lists the type; the new-race form does not offer it                                   |
| T221 | Dashboard: create four upcoming races on different dates                                                      | The panel “Upcoming member races” lists the next three, soonest first, each with its type pill and a link to its race page        |
| T222 | Dashboard: a race starting today, a past race, and no upcoming races at all                                   | Today’s and past races are not in the panel; with none upcoming it says “No upcoming races”; the bottom link opens the Races list |
| T223 | Dashboard: join one of the listed races, then leave it                                                        | “You’re entered” appears on that race only while you have an entry                                                                |
| T224 | Dashboard: sign in without the Races section; then as a member with Calendar and Races both                   | No races panel without the section; both panels show and the events panel, its RSVP display and the pills still work as before    |
| T225 | Dashboard shortcuts for a member with and without the Races section                                           | Races and My race history shown only with the section                                                                             |
| T226 | Keyboard-only and screen reader pass over the list, race page, forms and the panel; zoom to 200%; phone width | Everything reachable and readable                                                                                                 |
| T227 | Page times for the list, a race with about 30 entries and the dashboard; note cold start                      | Recorded for the performance record                                                                                               |
