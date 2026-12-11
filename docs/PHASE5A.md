# Phase 5a — Event types and event administration

Event Managers can now create, edit, publish, duplicate and delete events, and administrators can manage event types, including limiting an event type to chosen classifications. **Members cannot see events yet:** the calendar, event page, RSVP and dashboard panel arrive in Phase 5b.

## A. Steps

1. Unzip over the project (the zip contains only new and changed files; the files it replaces are listed in section E).
2. `npm run db:generate` (adds `event_type`, `event_type_classification`, `event`, `event_rsvp`), review the SQL, then `npm run db:migrate`.
3. `npm run db:seed` (adds the permissions `event.manage`, `event.delete`, `event.manage_types`, gives them to Event Manager, and adds the five starter types: Group Run, Race, Social, Meeting, Volunteer).
4. `npm run check`, then `npx prettier --write .` and `npm run lint`, then `npm test`.

## B. What was built

- **Event types** (Administration → Event types, `event.manage_types`): name (≤40), short label (2–4 letters/digits, unique), colour from 8 contrast-checked colours, order, retire/restore. Retired types stay on existing events but cannot be chosen for new ones. Each type is visible to everyone, or only to chosen classifications (Event Managers always see every type). The edit screen states how many published events a visibility change affects.
- **Events** (Administration → Events, `event.manage`): list with filters (title, type, when, status, date range, 25 per page); new event (saved as a **draft**); edit; publish / unpublish; duplicate to another date (new draft, no RSVPs, multi-day length kept); RSVP list (names by Going / Maybe / Can’t go) when RSVP is on; delete (`event.delete`, permanent, states the RSVP count).
- Dates and times are stored exactly as typed and shown as Central Time; no time-zone conversion.
- Audit actions: `event.created/edited/published/unpublished/deleted`, `event_type.created/edited/retired/restored`. Edits record field names only, never text; deletes record the RSVP count.
- The Administration area now also opens for `event.manage` or `event.manage_types`; the dashboard gets an "Event administration" shortcut for `event.manage`.

## C. Checklist (please report Passed or describe what happened)

| #    | Test                                                                                                                                                                                                                                                              |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T98  | After migrate and seed, Administration → Event types lists Group Run (RUN), Race (RACE), Social (SOC), Meeting (MTG), Volunteer (VOL) with different colours, each "Everyone", status Active. Running `npm run db:seed` again changes nothing.                    |
| T99  | Add a type (e.g. name "Clinic", label "CLN", a colour). It appears in the list as Active and Everyone.                                                                                                                                                            |
| T100 | Try to add a type with the name "race" (any case), then one using label "RUN": each is refused with a clear message. A label of "X" (1 character) or "ABCDE" is refused.                                                                                          |
| T101 | Open a type, change name, label, colour and order, save. The list shows the changes.                                                                                                                                                                              |
| T102 | On a type choose "Only these classifications" with none ticked and save: refused. Tick one classification and save: the list shows it under "Visible to". Switch back to "Everyone": list shows Everyone. The screen shows the published-event count warning.     |
| T103 | Retire "Clinic": status Retired. In New event its name is not offered. Restore it: offered again.                                                                                                                                                                 |
| T104 | New event: fill title, type, date only, save. It opens saved as a **Draft** with the notice about publishing.                                                                                                                                                     |
| T105 | New event with every field filled (start 6:00 AM, end 7:30 AM, location, organizer, description, extra info, https:// website, RSVP on): saved; opening it shows the values you typed.                                                                            |
| T106 | Validation: empty title, no type, no date, an end date before the date, an end time without a start time, an end time before the start time on a single day, and a website starting `http://` are each refused with a message, and the form keeps what you typed. |
| T107 | Publish a draft: status Published. Unpublish: status Draft again.                                                                                                                                                                                                 |
| T108 | Edit an event and save; change nothing and save again: both succeed. In Administration → Audit log (or the database) `event.edited` shows field names only, never your text.                                                                                      |
| T109 | Duplicate a multi-day event to a new date: a new Draft appears with the same details, the end date moved by the same number of days, RSVP setting kept.                                                                                                           |
| T110 | Events list: filter by title text, by type, by Draft / Published, by Upcoming / Happening now / Past, and by date range. Paging shows when there are more than 25 events (create extras with Duplicate if you wish).                                              |
| T111 | Delete an event as System Administrator: a confirmation appears; after confirming, it is gone and the list says "Event deleted."                                                                                                                                  |
| T112 | As a member holding Event Manager only (no `event.delete`): you can create/edit/publish/duplicate, the Delete section does not appear, and posting a delete directly is refused (403).                                                                            |
| T113 | As a member with no event permissions: opening `/admin/events`, `/admin/events/new` and `/admin/event-types` shows an access-denied page (403). Events and Event types links do not appear in the admin menu.                                                     |
| T114 | As a member with only `event.manage_types` (give it through a custom role): the admin area opens, Event types works, `/admin/events` is refused.                                                                                                                  |
| T115 | Performance: record the load time of Administration → Events and Event types, and any cold-start times. Also confirm both pages work on a phone-width screen, by keyboard alone, and with the screen reader reading the table headers and form labels.            |

## D. Notes

- The Event Manager role description in an existing database keeps its old wording (the seed only inserts missing rows). It can be edited under Roles.
- RSVP names and counts for members, the calendar and the event page are Phase 5b; Event Managers can already see RSVP names here once responses exist.

## E. Files this zip replaces (please let it overwrite)

`src/lib/server/db/identity-schema.ts`, `src/lib/server/authz/seed-data.ts`, `seed-data.test.ts`, `admin-area.ts`, `admin-area.test.ts`, `src/lib/dashboard/shortcuts.ts`, `shortcuts.test.ts`, `src/routes/admin/+layout.server.ts`, `src/routes/admin/+layout.svelte`, `scripts/seed.ts`.
