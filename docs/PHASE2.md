# Phase 2 – Classifications, roles, section access, exceptions, audit viewer

Apply on top of your working Phase 1 project (copy the files from the zip over it, keeping folder structure).

## Steps

1. **Copy files** from `nme-app-phase2.zip` into the project (overwrites 10 Phase 1 files, adds the rest).
2. `src/lib/ui/ui.css`: the zip already contains the focus-ring fix (`#0b3d91`) and new helper classes. If you had your own edits to this file, merge by hand.
3. **Delete the obsolete tests' old imports**: nothing to do; `seed-data.test.ts` and `rules.test.ts` are replaced.
4. `npm run db:generate` then `npm run db:migrate` (adds columns and 3 tables).
5. `npm run db:seed` (adds sections, the two new permissions, default section access; marks built-in rows; it does not undo anything you have changed).
6. `npm run lint`, `npm run check`, `npm test`, `npx playwright test`.
7. Sign in as the System Administrator and work through the checklist. (Existing admins: the System Administrator role gets the two new permissions automatically; the User Administrator gets `member.grant_exception` only.)
8. Housekeeping from Phase 1 still open: remove the temporary `console.error` in `2fa-setup/+page.server.ts`; `git init` outside OneDrive; tag `phase-1`, and `phase-2` once the checklist passes.

## Checklist (record PASS/FAIL)

| #   | Do                                                                                                        | Expect                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| T20 | Open Admin                                                                                                | Sub-navigation shows Members, Classifications, Roles & permissions, Audit log (System Administrator).                                     |
| T21 | Classifications list                                                                                      | Two built-in rows, member counts, no Retire button on them.                                                                               |
| T22 | Create classification "Coach"; tick two sections; save                                                    | Saved; audit row `classification.created` and `classification.section_access_changed`.                                                    |
| T23 | Create a test member classified "Coach"; sign in as them                                                  | Only the ticked sections are reachable. Visit `/board/minutes` directly: 403 "You do not have access".                                    |
| T24 | Untick a section for Board Member with members present, without the confirm box                           | Refused with the member count. With the box ticked: saved. Tick it back afterwards.                                                       |
| T25 | Turn on 2FA for "Coach" (with the confirm box)                                                            | Saved; Coach members are sent to 2FA setup on next click. Turn it off again.                                                              |
| T26 | Edit Board Member's 2FA flag                                                                              | It is editable (not locked) and needs the confirm box. Restore it to required.                                                            |
| T27 | Retire "Coach" while a member holds it                                                                    | Refused ("N members still have this classification"). Move the member, retire, then Restore.                                              |
| T28 | Roles: open System Administrator                                                                          | Fields and checkboxes disabled; message says it is locked.                                                                                |
| T29 | Roles: open User Administrator                                                                            | 2FA checkbox is locked on; cannot be saved off.                                                                                           |
| T30 | Create role "Race Director" with two permissions                                                          | Created; audit `role.created`. Permissions you do not hold are disabled.                                                                  |
| T31 | Retire a role someone holds                                                                               | Refused. Retire an unused custom role: works; built-in roles show no Retire button.                                                       |
| T32 | Member screen: Exceptions card; grant "Financial Statements" to a General Member, reason "Treasurer help" | Recorded with your name and date. Effective-access table shows it via "A personal exception". Reason under 5 characters is refused.       |
| T33 | Sign in as that member                                                                                    | `/board/financial-statements` is allowed; `/board/minutes` still 403. Remove the exception: next click is 403 again, without signing out. |
| T34 | Audit log: filter by action `exception`, then by date                                                     | Rows filter correctly; pages of 50; no export, no edit. A User Administrator (no `audit.view`) gets 403 on `/admin/audit`.                |

## Notes

- Phase 3+ pages must be built under the prefixes in `src/lib/server/authz/sections.ts` (for example `/calendar`, `/board/minutes`). The hook refuses the request before page code runs, and each page must also call `requireSection`.
- `guards.test.ts` still enforces that every admin action starts with `guard(`.
