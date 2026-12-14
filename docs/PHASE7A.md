# Phase 7a — Race types

Administrators can now add, edit, order, retire and restore **race types** (Road, Trail, Triathlon, Track, Bike, Other to start). Races themselves arrive in 7b, so members see nothing new yet. Design: Feature Design Phase 7 v0.2 (P7-18 to P7-21, P7-23).

## A. Steps

1. Unzip over the project (only new and changed files; the files it replaces are listed in section E).
2. `npm run db:generate` (adds the `race_type` table). Review the SQL: one new table with unique constraints on `key` and `short_label`. Then `npm run db:migrate`.
3. `npm run db:seed` (adds the permissions `race.manage` and `race.manage_types` and gives them to Event Manager; System Administrator gets both; adds the six starter race types). Safe to run twice.
4. `npm run check`, then `npx prettier --write .` and `npm run lint`, then `npm test`.

## B. What was built

- **Two permissions** (catalogue 23 → 25): `race.manage` (used from 7b; nothing uses it yet) and `race.manage_types`. Held by System Administrator and Event Manager by default.
- **Administration → Race types** (opens for anyone with `race.manage_types`): list with the coloured pill, name, number of races (always 0 until 7b) and status; add a type; edit name, short label (2 to 4 letters or digits, unique), colour (the same palette and contrast checks as event types) and display order; retire and restore. Types are never deleted. Not limited by classification.
- **Starter types** (inserted once, never overwritten): Road (ROAD, blue), Trail (TRL, orange), Triathlon (TRI, purple), Track (TRK, teal), Bike (BIKE, green), Other (OTH, slate).
- **Administration menu and landing:** Race types appears for holders of `race.manage_types`; /admin sends someone who holds only that permission to the Race types list.
- **Audit:** `race_type.created`, `race_type.edited` (field names only), `race_type.retired`, `race_type.restored`.
- **Tests added or updated:** race type rules and starter types, admin area list and landing, seed data (25 permissions, Event Manager defaults) and a structural test that every race type page and action needs `race.manage_types`.

## C. Checklist (please report Passed or describe what happened)

You need: an administrator, an Event Manager, and a General Member without extra roles.

| #    | Test                                                                                                                                               | Expected                                                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| T188 | After the seed, open Administration → Roles & permissions                                                                                          | `race.manage` and `race.manage_types` exist and are held by System Administrator and Event Manager; the catalogue shows 25 permissions |
| T189 | Open Administration → Race types after the seed; then run `npm run db:seed` again and reload                                                       | The six starter types appear with their labels and colours; the second seed adds nothing and changes nothing                           |
| T190 | As the General Member open `/admin/race-types`; as the Event Manager open it                                                                       | No access for the member; the Event Manager sees Race types in the Administration menu                                                 |
| T191 | Add a type; try a duplicate name (also in different upper/lower case), a duplicate short label, labels of 1 and of 5 characters, and an empty name | The valid type is saved; each invalid one is refused with a clear message and your typing is kept                                      |
| T192 | Edit a type's name, label and colour; try each of the eight colours                                                                                | The saved pill matches; every colour shows readable text                                                                               |
| T193 | Retire a type, then restore it                                                                                                                     | The page says the type is retired and what that means; the list shows Retired, then Active again                                       |
| T194 | Change the display order numbers of two types                                                                                                      | The list order changes and persists                                                                                                    |
| T195 | Send a hand-built POST to add, edit or retire a type as a member without `race.manage_types` (browser developer tools)                             | Refused (403)                                                                                                                          |
| T196 | Open Audit log                                                                                                                                     | `race_type.created`, `edited`, `retired` and `restored` rows with ids and field names only, no names or labels                         |
| T197 | Keyboard-only pass and phone width over the list and edit screens                                                                                  | Everything reachable and readable; colour is never the only signal (the label and name are shown)                                      |
| T198 | Note the page time for the list and edit screens, and a cold start                                                                                 | Recorded for the performance record                                                                                                    |

## D. Notes

- The “Races” column shows 0 until 7b, when races exist.
- Retiring a type is allowed even if races use it (7b); those races keep it, and the type cannot be chosen for new races.

## E. Files

New: `src/lib/server/races/starter-types.ts`, `seed.ts`, `rules.ts`, `rules.test.ts`, `service.ts`; `src/routes/admin/race-types/+page.server.ts`, `+page.svelte`, `[id]/+page.server.ts`, `[id]/+page.svelte`; `docs/PHASE7A.md`.

Replaces: `src/lib/server/db/identity-schema.ts` (adds `race_type`), `src/lib/server/authz/seed-data.ts`, `seed-data.test.ts`, `admin-area.ts`, `admin-area.test.ts`, `src/lib/server/guards.test.ts`, `src/routes/admin/+layout.server.ts`, `src/routes/admin/+layout.svelte`, `scripts/seed.ts`.
