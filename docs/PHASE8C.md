# Phase 8c: moderation and search

## Steps

1. Unzip over the project. **No database change and no seed change** (the topic and post tables from 8b already hold the removal and moderator-edit columns).
2. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
3. Run the checklist below. You need: a Forum Moderator (the starter categories list that role as moderator), a General Member, and a Forum Moderator who is not a Board Member (for T284).

## Checklist

| #    | Test                                                                                       | Expected                                                                 |
| ---- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| T279 | As a moderator, edit another member's post                                                 | Shows “edited by a moderator”; the audit log has the action without text |
| T280 | As a moderator, remove a reply                                                             | Members no longer see it; moderators see it greyed out with Restore      |
| T281 | Restore it                                                                                 | It returns in its place; counts return                                   |
| T282 | Remove a discussion (its opening post)                                                     | The whole discussion disappears for members; restore brings it back      |
| T283 | Open “Removed items” as a moderator and as a member                                        | Moderator sees them; the member is refused                               |
| T284 | As a Forum Moderator who is not a Board Member, try to moderate a Board discussion by hand | Looks like it does not exist                                             |
| T285 | As a General Member, send a moderator action by hand                                       | Refused                                                                  |
| T286 | Search a word used in a discussion; search a quoted phrase; search with a minus word       | Correct results; odd punctuation never errors                            |
| T287 | Search a word that appears only in a Board discussion as a General Member                  | No results; no hint the Board result exists                              |
| T288 | Search a word in a removed post and in a retired category                                  | Never found                                                              |
| T289 | Search a word in three posts of one topic                                                  | The topic appears once                                                   |
| T290 | Search results paging                                                                      | 25 per page; the search words are kept                                   |
| T291 | Check the audit viewer for every moderation action                                         | Each action is present with ids, never text or titles                    |
| T292 | Anonymize a member who posted; view threads and search results                             | Anonymous display everywhere                                             |
| T293 | Move a member between classifications while they are in a thread                           | Access follows the new classification on the next page load              |
| T294 | Page times: search, thread with removed items, moderator view; cold start                  | Recorded in the performance record                                       |

## Notes for testing

- Moderators see removed replies greyed out inside the thread with a Restore button; members never see them.
- Removing a discussion is done with "Remove discussion" at the top of the thread; the first post has no separate Remove button.
- "Removed items" is a link on the category page, shown to moderators only.
- Search: /forum/search, also the search box on the forum home and category pages. Quotes find a phrase, a minus sign leaves a word out.
- Audit log entries: forum.post_edited_by_moderator, forum.post_removed, forum.post_restored, forum.topic_removed, forum.topic_restored (ids only).

## New files

`forum/moderation.ts`; `routes/forum/search/+page.*`; `routes/forum/c/[id]/removed/+page.*`.

## Changed files

`forum/rules.ts` and test (search cleaning, page numbers), `forum/visible.ts` (removed items, search, moderator view of threads), `routes/forum/+page.svelte`, `routes/forum/c/[id]/+page.*`, `routes/forum/t/[id]/+page.*`, `routes/forum/t/[id]/posts/[postId]/+page.*`, `ui/forum.css`, `guards.test.ts`.
