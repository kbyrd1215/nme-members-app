# Phase 9c: Cover photographs, dashboard panel, shortcuts

## Steps

1. Unzip over the project (replaces the files listed below).
2. **No new migration and no new seed.** The article table already has the photograph columns (9b). `npm run db:generate` should report nothing to do.
3. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
4. Run the checklist below. You need a System Administrator or Content Editor, a General Member, and a member without the News & Blog section (T351). File upload must be set up (R2 settings), as for race photographs.

## Checklist

| #    | Test                                                                                                  | Expected                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| T343 | Add a cover photograph without alternative text (leave the description box empty, then choose a file) | Refused until a description is entered                                                                         |
| T344 | Add a phone photograph (portrait)                                                                     | Upright on the card and the article; camera data not kept                                                      |
| T345 | Add a 6 MB camera picture                                                                             | Accepted after the browser reduces it; record how long it took                                                 |
| T346 | Replace and remove the cover photograph                                                               | Old files no longer shown or reachable                                                                         |
| T347 | Try to upload a non-image by hand                                                                     | Refused                                                                                                        |
| T348 | Open a photograph address after one hour                                                              | No longer works; reloading the page gives a new one                                                            |
| T349 | Card thumbnails on /news with 10 photographs                                                          | Page stays quick; layout holds on a phone                                                                      |
| T350 | Dashboard "Recent news & blog" as a General Member                                                    | Three newest published items with kind, date and excerpt; drafts never shown                                   |
| T351 | Dashboard as a member without the section                                                             | No panel                                                                                                       |
| T352 | Unpublish the newest item                                                                             | It leaves the panel at once                                                                                    |
| T353 | Shortcuts                                                                                             | News and Blog and Club sponsors show with their sections; administration shortcuts with their permissions only |
| T354 | Delete an article that has a photograph                                                               | Photograph files removed                                                                                       |
| T355 | Screen-reader pass over a card, an article with a photograph and the sponsor grid                     | Headings, alternative text and links read correctly                                                            |
| T356 | Narrow phone width for /news, an article and /sponsors                                                | No sideways scrolling                                                                                          |
| T357 | Review the whole audit log for Phase 9                                                                | No titles, text, names, notes, addresses or keys anywhere                                                      |
| T358 | Page times: dashboard, /news with photographs, article with photograph; cold start                    | Recorded in the performance record                                                                             |

## Notes for testing

- **Where it is:** open an article in News and Blog (administration). The new **Photograph (optional)** box is below the text form. A new article must be saved (as a draft is fine) before a photograph can be added.
- **How it works:** type the description first, then choose the file. The picture uploads as soon as you choose it. A new description is needed each time you replace the photograph. To change only the description, use **Save description**.
- **T343:** choose a file with the description box empty. You get a message and nothing is uploaded.
- **T347:** the file chooser only offers images, so to test "by hand" rename a text file to `x.jpg` and choose it (it cannot be read as a picture and is refused), or use the browser's developer tools to send the confirm request for a ticket whose file was never uploaded (refused: "The upload did not arrive").
- **T348:** copy the photograph's address (right-click, copy image address) and try it again after an hour. Reloading the article gives a working address.
- **T350 to T352:** the panel appears on the home page for members who hold the News & Blog section. It shows the three newest published items of News and Blog together. Empty state: "No news yet."
- **Cards** show a small square thumbnail with no extra description (the title beside it already says what it is). The article page shows the large photograph with the description you typed as its alternative text.
- **Audit actions added:** content.photo_set, content.photo_removed (both carry only the kind). Changing just the description is recorded as content.article_edited with the field name `photo_description`.
- **Shortcuts added (22 in all for someone with everything):** News and Blog, Club sponsors, News and Blog (administration), Sponsor administration.
- T357: the audit viewer should show ids and kinds only for every sponsor and article action in Phase 9.

## New files

`src/lib/server/content/cover.ts`; `src/lib/ui/CoverUploader.svelte`; `src/routes/admin/content/[id]/cover/{ticket,confirm}/+server.ts`.

## Changed files

`src/lib/server/content/{rules,rules.test,visible}.ts` (description rule, thumbnail and cover addresses, recent items); `src/routes/admin/content/[id]/+page.{server.ts,svelte}` (photograph box, description and remove actions); `src/routes/news/a/[id]/+page.svelte`; `src/lib/ui/ArticleList.svelte`; `src/lib/ui/content.css`; `src/routes/+page.{server.ts,svelte}` (dashboard panel); `src/lib/dashboard/shortcuts.ts` and `.test.ts`; `src/lib/server/guards.test.ts`.
