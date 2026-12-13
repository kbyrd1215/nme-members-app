# Phase 5b — Member calendar, event page, RSVP and dashboard panel

Members with the Calendar section can now see published events on a month calendar (grid on a wide screen, agenda list on a phone), open an event, and RSVP. The dashboard has an "Upcoming events" panel and a Calendar shortcut.

## A. Steps

1. Unzip over the project (only new and changed files; files it replaces are listed in section E).
2. No database change and no new permissions, so **no migrate or seed is needed**.
3. `npm run check`, then `npx prettier --write .` and `npm run lint`, then `npm test`.

## B. What was built

- **One visibility rule** (`src/lib/server/events/visible.ts`) is the only way member pages read events. A member sees an event when it is published and its type is visible to their classification. Event Managers (`event.manage`) also see drafts (marked Draft) and every type. A hidden event is "not found" everywhere: calendar, agenda, legend, "+N more", event page, RSVP and the dashboard. Structural tests fail the build if a member page reads events any other way.
- **Calendar** (`/calendar`, needs the Calendar section): month grid (Sunday first) with up to three events per day and "+N more" (opens the agenda); agenda list grouped by day; Previous / Next / Today, month and year pickers; "Month grid" and "Agenda list" buttons to force a layout (otherwise the grid shows on wide screens and the agenda on narrow ones). Legend of the event types you can see. Multi-day events appear on every day they cover. Today is highlighted (Central Time).
- **Event page** (`/calendar/[id]`): date and time (Central Time, or "all day"), location, organizer, website (https only), description, additional information.
- **RSVP** (only when the event has RSVP on): Going / Maybe / Can’t go, change any time, withdraw. Closes after the event’s last day (then the page says "RSVP has closed" and keeps the lists). Members see names for Going and Maybe and only a count for Can’t go; Event Managers see all names. Anonymized members show as "Anonymous member". The member always comes from the session.
- **Dashboard**: "Upcoming events" (the next three visible events that have not finished) for members with the Calendar section, and a "Calendar" shortcut.
- No automatic notifications are sent for events.

## C. Checklist (please report Passed or describe what happened)

Before starting, make sure you have: a published Group Run (RSVP on, a few days ahead), a published multi-day Race (RSVP on), a draft event, at least 5 published events on one day, an event with RSVP off, one past event (RSVP on), and a type restricted to one classification (for example Meeting limited to Board). You need two or three test accounts: a General Member, a Board member (or whatever classification you restricted to), and an Event Manager.

| #    | Test                                                                                                                                                                                                                                                                                                                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T116 | As a General Member: `/calendar` opens on the current month with today highlighted, the legend shows the types you can see, and published events appear as coloured chips with the type label and title.                                                                                                                |
| T117 | Previous, Next and Today move the month. Pick another month and year with the pickers and press Go. Going from December to January changes the year.                                                                                                                                                                    |
| T118 | A multi-day event shows on every day it covers. An all-day event and a timed event can share a day.                                                                                                                                                                                                                     |
| T119 | A day with five or more events shows three chips and "+2 more" (or similar). Pressing it opens the agenda list for that month with all of them.                                                                                                                                                                         |
| T120 | On a wide window the grid shows. Narrow the window below about 720 px (or use a phone): the agenda list shows instead. The buttons "Month grid" and "Agenda list" force either layout on any width.                                                                                                                     |
| T121 | Agenda list: events are grouped under their date, all-day first, then by time, each with type label, title, time and location. A month with no events says so.                                                                                                                                                          |
| T122 | Open an event: date and time (Central Time) or "all day", location, organizer, website link, description and additional information all show. Line breaks in the description are kept. The website opens in the same or new tab as you click it; only https links appear.                                               |
| T123 | A draft event is **not** visible to the General Member anywhere (grid, agenda, "+N more", legend counts). Opening its address directly (copy from the Event Manager’s browser) shows "Event not found".                                                                                                                 |
| T124 | An event of a type restricted to another classification is invisible to the General Member everywhere (grid, agenda, legend, event page by direct address, dashboard) and is visible to a member of the allowed classification.                                                                                         |
| T125 | Event Manager: sees drafts on the calendar marked "Draft" (dashed outline in the grid, a Draft badge elsewhere) and sees every type, even restricted ones. The event page offers "Edit this event" and the calendar offers "Manage events". General Members see neither link.                                           |
| T126 | Unpublish a published event as Event Manager: it disappears for the General Member immediately (reload), RSVPs are kept; publish it again and it returns with its RSVPs.                                                                                                                                                |
| T127 | RSVP: press Going. The page says "Your response was saved", the button shows as selected, and your name appears under Going (1).                                                                                                                                                                                        |
| T128 | Change the answer to Maybe, then Can’t go: the name moves between lists. Under Can’t go a member sees only the count, no names.                                                                                                                                                                                         |
| T129 | Withdraw my response: your name is gone from the lists and no response is shown as yours.                                                                                                                                                                                                                               |
| T130 | Sign in as a second member and respond Going: the first member sees both names under Going. Event Managers see the names under Can’t go as well; General Members do not.                                                                                                                                                |
| T131 | An event with RSVP off shows no RSVP section at all.                                                                                                                                                                                                                                                                    |
| T132 | A past event with RSVP on says "RSVP has closed", keeps the lists, and has no response buttons. An event that ends today still accepts RSVPs today.                                                                                                                                                                     |
| T133 | A multi-day event that has started but not ended still accepts RSVPs.                                                                                                                                                                                                                                                   |
| T134 | A draft cannot be RSVP’d to: Event Managers see "Members cannot respond until the event is published", and no buttons.                                                                                                                                                                                                  |
| T135 | An anonymized member’s RSVP shows as "Anonymous member" to General Members and under their real name to administrators. (Skip if you have no anonymized member with an RSVP; say so.)                                                                                                                                   |
| T136 | Dashboard: "Upcoming events" shows the next three visible events that have not finished (a multi-day event in progress counts), with type label, title, date, time and location, and links to the event. With none, it says "No upcoming events." The panel never shows drafts or restricted types to a General Member. |
| T137 | The dashboard has a "Calendar" shortcut for members with the Calendar section, and "Event administration" for Event Managers. A member without the Calendar section sees neither the panel nor the shortcut, and `/calendar` shows access denied (403).                                                                 |
| T138 | `/calendar/not-an-id` and `/calendar/00000000-0000-0000-0000-000000000000` both show "Event not found". `/calendar?month=garbage` and `?month=2026-13` fall back to the current month without an error.                                                                                                                 |
| T139 | Keyboard and screen reader: you can reach every chip, button and picker with Tab; chips announce title, type and time; the grid has day-of-week column headers; the RSVP buttons announce which one is selected.                                                                                                        |
| T140 | Colours: every type chip is readable (label and title contrast with the colour), also with the browser zoomed to 200%.                                                                                                                                                                                                  |
| T141 | Performance: record the load time of `/calendar` (month with many events), an event page and the dashboard, and any cold-start times.                                                                                                                                                                                   |

## D. Notes

- Dates and times are shown exactly as the Event Manager typed them, as Central Time.
- Attendance download, recurring events, RSVP limits and automatic event notifications are future work.

## E. Files this zip replaces

`src/lib/dashboard/shortcuts.ts`, `src/lib/dashboard/shortcuts.test.ts`, `src/routes/+page.server.ts`, `src/routes/+page.svelte`, `src/lib/server/guards.test.ts`.

## F. Changes after your first checklist run (fix 1)

- **Event website link** now opens in a new tab (with `noopener noreferrer`, and a hidden "opens in a new tab" note for screen readers).
- **Finished events (T133):** an event now counts as finished when its end time has passed on its last day (an event with no end time lasts to the end of its last day, because we do not guess a length). Finished events leave the dashboard "Upcoming events" panel, and **RSVP closes at that moment** instead of at midnight. This changes the earlier design rule "RSVP closes after the event's last day"; Requirements will say so. The calendar grid and agenda still show the whole day's events, so today's finished events remain visible there.
- **Dashboard panel** shows your own RSVP on each event that takes RSVPs ("Your RSVP: Going", or "RSVP open: you have not responded").

Re-check after applying: T133 (set an event's end time a few minutes in the past, confirm it is gone from the dashboard panel and RSVP shows "closed"; an event ending later today stays), T136, T132 (a timed event today that has ended now shows "RSVP has closed").
