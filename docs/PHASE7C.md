# Phase 7c: race photographs

## Install

1. Unzip over the project (only new and changed files are included).
2. `npm run db:generate`, open the new SQL in `drizzle/` and confirm it only creates `race_photo` and `race_photo_upload` with their indexes and unique keys.
3. `npm run db:migrate`. No seed change.
4. `npm run check`, `npx prettier --write .`, `npm run lint`, `npm test`.
5. The bucket CORS rule and the 1-day `pending/` lifecycle rule from Phase 3b already cover this (the browser sends two PUTs to `pending/`). Nothing to change in Cloudflare.

## How it works

Ticket (two pending keys) -> the browser PUTs both JPEGs straight to R2 -> confirm checks both sizes (viewing copy 2 MB, thumbnail 200 KB) and the first bytes, copies both to `races/<random>` and inserts the row in one transaction that re-checks the limit of 10 per member per race. Pictures are drawn onto a canvas in the browser (1,600 px and 400 px, upright, no camera data). Viewing addresses are signed for one hour.

## New files

`src/lib/races/{photos,photo-resize,photos.test}.ts`, `src/lib/server/races/photos.ts`, `src/lib/ui/PhotoUploader.svelte`, `src/routes/races/[id]/photos/{ticket,confirm}/+server.ts`, `src/routes/races/[id]/photos/[photoId]/+page.{server.ts,svelte}`.

## Changed files (replace yours)

`src/lib/server/db/identity-schema.ts` (adds `race_photo`, `race_photo_upload`), `src/lib/server/races/{service,visible}.ts`, `src/lib/server/documents/service.ts` (storage figure counts photographs), `src/lib/server/guards.test.ts`, `src/lib/ui/races.css`, `src/routes/races/+page.svelte` (Photos column on Completed), `src/routes/races/[id]/+page.{server.ts,svelte}`, `src/routes/admin/documents/+page.svelte`.

## Checklist T228 to T244

| #    | Test                                                                                                                            | Expected                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| T228 | Open an upcoming race                                                                                                           | No photograph controls                                                                                      |
| T229 | On a real iPhone and a real Android phone, take a portrait picture and upload it to a completed race                            | The picture appears upright in the thumbnail and in the viewing copy; the result is recorded for the design |
| T230 | Upload one photograph from a computer                                                                                           | Thumbnail appears in the gallery; the audit shows race.photo_added                                          |
| T231 | Upload a very large camera picture (over 10 MB)                                                                                 | Works; the stored viewing copy is at most 1,600 pixels and under 2 MB                                       |
| T232 | Upload a picture that has GPS data, then check the stored copy                                                                  | No location data remains in the stored picture                                                              |
| T233 | Try a PNG, a GIF, and a .jpg that is really text                                                                                | PNG and GIF are converted by the browser; the fake file is refused; nothing is left in the bucket           |
| T234 | Hand-built ticket and confirm requests: wrong race, another member’s ticket, expired ticket, an upcoming race, oversized object | Each refused; objects removed                                                                               |
| T235 | Upload ten photographs, then try an eleventh                                                                                    | The eleventh is refused with a clear message; another member can still upload                               |
| T236 | Close the tab during an upload; check pending/ the next day                                                                     | Objects cleared by the lifecycle rule; no database row                                                      |
| T237 | Open a thumbnail                                                                                                                | The photograph page shows the viewing copy, uploader and date, with Previous and Next through the album     |
| T238 | Remove your own photograph; try to remove another member’s                                                                      | Own removed (both objects deleted); the other refused                                                       |
| T239 | As a manager remove another member’s photograph                                                                                 | Removed; audit shows a manager removal                                                                      |
| T240 | Delete a race that has photographs (manager)                                                                                    | The confirmation states the photograph count; all stored objects are deleted                                |
| T241 | Leave a race that has your photographs                                                                                          | Photographs stay and still show your name                                                                   |
| T242 | Open a photograph address copied earlier after more than an hour; try the stored key by hand                                    | Expired address is refused; the stored key is not reachable                                                 |
| T243 | Check the storage-used figure after the uploads                                                                                 | Counts documents and photographs                                                                            |
| T244 | Page times for a race with 24 photographs and an upload of a 6 MB camera picture; note cold start                               | Recorded for the performance record                                                                         |
