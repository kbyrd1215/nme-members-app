# Phase 8a: forum categories and access

## Install

1. Unzip over the project (only new and changed files are included).
2. `npm run db:generate`, open the new SQL in `drizzle/` and confirm it only creates `forum_category`, `forum_category_classification` and `forum_category_role` with their keys and indexes.
3. `npm run db:migrate`
4. `npm run db:seed` (adds the permission `forum.manage_categories`, held by the System Administrator, and the four starter categories; safe to repeat).
5. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
6. Give the System Administrator account a fresh sign-in if the Forum item does not appear in Administration (permissions are read on each request, so a page reload should be enough).

## How access works

A member needs the Forum section first. Then a category is visible when its "everyone" switch is on, or the member's classification is listed, or the member holds a listed role. Nothing set means nobody (deny by default). Starting discussions: any member who can view, unless roles are listed. Moderators: listed roles, and only where they can also view. `categoryAccess()` in `src/lib/server/forum/access.ts` is the only place these rules exist.

## New files

`src/lib/server/forum/{access,access.test,rules,rules.test,starter-categories,starter-categories.test,seed,service,forms,visible}.ts`, `src/lib/ui/{CategoryForm.svelte,forum.css}`, `src/routes/admin/forum/` (list, `new`, `[id]`), `src/routes/forum/` (home, `c/[id]`).

## Changed files (replace yours)

`src/lib/server/db/identity-schema.ts` (three forum tables), `src/lib/server/authz/{seed-data,seed-data.test,admin-area,admin-area.test}.ts` (permission catalogue is now 26), `src/lib/server/guards.test.ts`, `src/routes/admin/+layout.server.ts` and `+layout.svelte` (Forum link), `scripts/seed.ts`.

## Checklist T245 to T258

| #    | Test                                                                                    | Expected                                                                        |
| ---- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| T245 | Run the migration and seed; open Administration → Forum                                 | The four starter categories exist with the access in section 4.2                |
| T246 | As a General Member, open /forum                                                        | The three open categories are listed; Board is not                              |
| T247 | As a Board Member, open /forum                                                          | All four are listed                                                             |
| T248 | As a General Member, open /forum/c/ followed by the Board category’s id typed by hand   | Looks exactly like a category that does not exist                               |
| T249 | As a User Administrator without forum.manage_categories, open /admin/forum              | Refused                                                                         |
| T250 | Create a category with the viewing switch off and nothing listed                        | Saved; no member sees it                                                        |
| T251 | List one classification and one role for viewing                                        | Members of that classification, and holders of that role, see it; others do not |
| T252 | List a role under “who may start discussions”                                           | Only that role (who can also view) sees “New discussion”                        |
| T253 | Change a member’s classification away from Board Member                                 | On their next page load the Board category is gone                              |
| T254 | Edit the viewing rules of a category                                                    | The screen states how many discussions are affected                             |
| T255 | Change the display order                                                                | The forum lists categories in the new order                                     |
| T256 | Retire a category, then restore it                                                      | Hidden from members while retired; everything returns on restore                |
| T257 | Try a duplicate name (different case); a 61-character name; a 201-character description | Each refused with a clear message                                               |
| T258 | Page times for /forum and /admin/forum; cold start                                      | Recorded in the performance record                                              |

Notes: discussions arrive in 8b, so category pages say "No discussions yet" and the discussion counts are 0 for now.
