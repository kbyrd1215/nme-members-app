# Phase 9b: News and Blog

## Steps

1. Unzip over the project (replaces the files listed below).
2. `npm run db:generate`, then open the new SQL file: it must create only `article` and `article_link` (with their indexes and foreign keys). Then `npm run db:migrate`.
3. **`npm run db:seed`** (adds `content.manage`, 28 permissions in all, and gives it to the Content Editor role; System Administrator holds it automatically).
4. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
5. Run the checklist below. You need a System Administrator, a Content Editor, a General Member, and a member without the News & Blog section (for T336).

## Checklist

| #    | Test                                                                                               | Expected                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| T315 | In the editor type each marker: heading, bold, italic, bulleted list, numbered list, link          | Preview and the published page show them correctly                                          |
| T316 | Type <script>alert(1)</script>, <b>x</b> and an <img src=x onerror=alert(1)> tag                   | Shown as typed text; nothing runs or draws                                                  |
| T317 | Type [click](<javascript:alert(1)>), [x](http://example.org), [x](<>) and [x](https://example.org) | Only the last becomes a link; the others stay as typed                                      |
| T318 | Type unmatched markers: *, **, [text, a lone #, and a line of 10,000 characters                    | Stay as typed; the page never errors                                                        |
| T319 | Open a link in an article                                                                          | Opens in a new tab; the club page keeps its window                                          |
| T320 | Empty excerpt versus a typed excerpt                                                               | Cards show the typed one or the first paragraph cut at about 200 characters without markers |
| T321 | Preview before saving                                                                              | Matches what members see after publishing                                                   |
| T322 | Titles of 121 characters; a News body of 5,001; a Blog body of 20,001; control characters          | Each refused with a clear message                                                           |
| T323 | Create a News item with three labelled links and a fourth; a link in a Blog post                   | Three accepted; the fourth and the Blog link are refused                                    |
| T324 | Save as draft                                                                                      | Not visible to members anywhere; visible in the administration list marked Draft            |
| T325 | Open the draft's member address as a General Member and as an editor                               | Looks like a missing page for both                                                          |
| T326 | Publish                                                                                            | Appears on /news (or /news/blog) with today's date, newest first                            |
| T327 | Set a future publication date                                                                      | Refused                                                                                     |
| T328 | Unpublish, then publish again                                                                      | Disappears, then returns with the same date and text                                        |
| T329 | Edit a published article                                                                           | Members see the change at once                                                              |
| T330 | Choose another member as author; anonymize that member                                             | Byline shows that member, then the anonymous label                                          |
| T331 | Create 12 News items                                                                               | Pages of 10, newest first; Next and Previous work                                           |
| T332 | Use the News                                                                                       | Blog switch                                                                                 | Each view shows only its kind |
| T333 | Administration list: search a title word, filter kind, state and author                            | Correct results; Clear filters keeps the list                                               |
| T334 | Delete an article                                                                                  | Confirmation states whether it is published; removed everywhere                             |
| T335 | Open /admin/content as a General Member, and send an action by hand                                | Refused                                                                                     |
| T336 | Open /news and an article as a member without the News & Blog section                              | Refused                                                                                     |
| T337 | Grant and remove content.manage on a role                                                          | Takes effect on the next page load                                                          |
| T338 | Check the audit viewer for every article action                                                    | Each present with ids and kind, never titles or text                                        |
| T339 | Keyboard-only: create, preview and publish an article                                              | Possible; headings and labels read correctly in a screen reader                             |
| T340 | Check that no {@html} appears in the news and sponsor folders and run the unit tests of the parser | None found; tests pass                                                                      |
| T341 | Page times: /news, an article, the editor, the administration list; cold start                     | Recorded in the performance record                                                          |
| T342 | Two editors save the same article at the same moment                                               | Last save wins and nothing is corrupted; both audited                                       |

## Notes for testing

- Photographs are not in this step (9c). The article table already has the photo columns, so 9c needs no new migration.
- The text help is the "How to format the text" box in the editor. **Preview the text** shows the text as members will see it; it does not save.
- "Save as draft" and "Save and publish" are on a new article; a published article shows "Save changes" and a separate Unpublish.
- The publication date defaults to today when an article is first published and can be changed to any earlier date.
- T340: the unit tests for the parser are in `src/lib/content/format.test.ts` and run with `npm test`. A test also fails the build if `{@html}` appears in the news pages, the content administration pages or the article components.
- Audit actions: content.article_created, content.article_edited (field names only), content.article_published, content.article_unpublished, content.article_deleted. Each carries the kind; none carries a title or text.
- Shortcuts and the dashboard panel arrive in 9c, as designed. Until then reach the pages from the left menu (News & Blog) and the administration menu.

## New files

`src/lib/content/{format,format.test,limits}.ts`; `src/lib/server/content/{rules,rules.test,forms,service,visible}.ts`; `src/lib/ui/{ArticleBody,ArticleForm,ArticleList}.svelte`, `src/lib/ui/content.css`; `src/routes/news/**`; `src/routes/admin/content/**`.

## Changed files

`src/lib/server/db/identity-schema.ts` (article, article_link), `authz/seed-data.ts` and `seed-data.test.ts` (28 permissions), `authz/admin-area.ts` and test, `routes/admin/+layout.server.ts` and `+layout.svelte` (News and Blog link), `src/lib/server/guards.test.ts`.
