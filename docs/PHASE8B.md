# Phase 8b: discussions, replies, dashboard panel

## Steps

1. Unzip over the project (replaces the files listed below).
2. `npm run db:generate` then open the new SQL file: it must create only `forum_topic` and `forum_post` and their indexes. Then `npm run db:migrate`. No seed change.
3. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
4. Run the checklist below, plus the deferred **T252** from 8a: only members holding a start role of a restricted category see "New discussion" there; in open categories everyone who can view it sees the button.

## Checklist

| #    | Test                                                                                         | Expected                                                                                |
| ---- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| T259 | Start a discussion in General Discussion                                                     | It appears in the list with you as author and 1 post                                    |
| T260 | Submit an empty title; a 151-character title; an empty text; a 5,001-character text          | Each refused with a clear message                                                       |
| T261 | Reply as a second member                                                                     | The reply shows with author and Central Time; reply count and latest contributor update |
| T262 | Write a reply with line breaks and an address like https://example.org                       | Line breaks kept; the address is plain text, not a link; nothing executes               |
| T263 | Edit your own post                                                                           | Shows “edited” with a time; the text changes                                            |
| T264 | Delete your own reply                                                                        | It disappears permanently; the counts update                                            |
| T265 | Delete your own discussion while it has no replies                                           | Removed permanently                                                                     |
| T266 | Try to delete your own discussion after someone replied (and by sending the request by hand) | Refused                                                                                 |
| T267 | Try to edit someone else's post by hand                                                      | Refused                                                                                 |
| T268 | Create more than 20 replies in one discussion                                                | Thread pages of 20; reply sends you to the last page                                    |
| T269 | Create more than 25 discussions in a category                                                | List pages of 25, newest activity first                                                 |
| T270 | Open a Board discussion link as a General Member                                             | Looks exactly like a discussion that does not exist                                     |
| T271 | Reply by sending the request by hand to a category you cannot see                            | Refused                                                                                 |
| T272 | View a deactivated member's posts; then display that member anonymously                      | Name shown, then “Former member” style anonymous display                                |
| T273 | Dashboard “Recent discussions” as a General Member and as a Board Member                     | Five newest topics; Board topics only for the Board Member                              |
| T274 | The Forum shortcut                                                                           | Appears with the Forum section only                                                     |
| T275 | Keyboard-only: start a discussion and reply                                                  | Possible; headings and labels read correctly in a screen reader                         |
| T276 | Retire a category that holds discussions                                                     | Its discussions leave the lists and the dashboard panel                                 |
| T277 | Two members reply at the same moment                                                         | Both replies saved; counts correct                                                      |
| T278 | Page times: category list, thread of 20 posts, dashboard; cold start                         | Recorded in the performance record                                                      |
| T252 | (re-run from 8a) "New discussion" button                                                     | Shown only to members who may start discussions in that category                        |

## New files

Server: `forum/posts.ts`; `src/lib/forum/limits.ts`; pages under `src/routes/forum/c/[id]/new`, `src/routes/forum/t/[id]` and `src/routes/forum/t/[id]/posts/[postId]`.

## Changed files

`db/identity-schema.ts` (forum_topic, forum_post), `forum/rules.ts` and tests, `forum/visible.ts`, `forum/service.ts` (real topic counts), `routes/forum/+page.*`, `routes/forum/c/[id]/+page.*`, `routes/+page.server.ts`, `routes/+page.svelte`, `dashboard/shortcuts.ts` and test, `ui/forum.css`, `guards.test.ts`.
