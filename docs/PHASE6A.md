# Phase 6a — Documents: administration and uploads

Managers can now upload, edit, replace, publish, unpublish and delete club documents (bylaws, general documents, board meeting minutes, financial statements) in Administration → Documents. **Members cannot see documents yet:** Club Documents, the Board pages and member downloads arrive in Phase 6b.

SP-6 passed all six checks, so downloads use signed addresses with the file name and content type set in the address.

## A. Steps

1. Unzip over the project (only new and changed files; the files it replaces are listed in section E).
2. `npm run db:generate` (adds `document`, `document_version`, `document_classification`, `document_upload`). Review the SQL: it should include a unique index `document_one_bylaws_idx` that ends with `WHERE kind = 'bylaws'`. Then `npm run db:migrate`.
3. `npm run db:seed` (adds the permissions `document.manage`, `minutes.manage`, `financial.manage`; the new role Board Secretary; and gives them to Content Editor, Board Secretary and Treasurer. System Administrator gets all three).
4. `npm run check`, then `npx prettier --write .` and `npm run lint`, then `npm test`.
5. Your R2 bucket CORS rule already allows PUT with Content-Type from the app origin (it works for photographs), so nothing changes there.

## B. What was built

- **Three permissions** (catalogue 20 → 23): `document.manage` (bylaws and general documents), `minutes.manage`, `financial.manage`. Holding one never covers another kind. New system role **Board Secretary** (holds `minutes.manage`). Content Editor gets `document.manage`; Treasurer gets `financial.manage`.
- **Administration → Documents** (opens for anyone with one of the three permissions; shows only the kinds that person manages):
  - list with filters (title, kind, status, date range; 25 per page) and a storage-used line;
  - **New document**: kind, title, date (meeting date for minutes, period end date for financial statements), description, file; general documents can be limited to chosen classifications. Saved as a **draft**;
  - **Document page**: edit details, publish / unpublish, version history with downloads, **Replace file** (adds a version and makes it current), delete (permanent, states the version count).
- **Files:** PDF, Word (.docx) and Excel (.xlsx), up to 25 MB. The file’s first bytes must match its type. File names are cleaned. Stored under a random key.
- **Upload flow:** ticket → direct upload to R2 → confirm (the server checks the real size and first bytes, then creates the record). Both endpoints check the permission for the document’s actual kind, the Origin header, and take the member from the session.
- **Only one bylaws record** can exist; new bylaws files are versions of it.
- **Audit:** `document.created`, `document.version_added`, `document.edited` (field names only), `document.published`, `document.unpublished`, `document.deleted` (with version count), `document.downloaded` (minutes and financial statements only; ids and version, never titles or file names).

## C. Checklist (please report Passed or describe what happened)

Create test accounts first: one General Member, one with the **Content Editor** role, one with **Treasurer**, one with **Board Secretary** (assign the role under Members). T142 (the spike) is already done.

| #    | Test                                                                                                                                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T143 | As a member with no document permissions, open `/admin/documents` and `/admin/documents/new`: access denied (403). The Documents link is not in the admin menu.                                                                                               |
| T144 | As the Content Editor open Administration: Documents appears, and the Kind choices are only Bylaws and General document.                                                                                                                                      |
| T145 | As the Treasurer, then as the Board Secretary: the Treasurer can add and see only financial statements; the Secretary only minutes. Typing another kind’s document address gives "Document not found".                                                        |
| T146 | Upload a PDF as a general document (as Content Editor or System Administrator): saved as a **Draft**, version 1, with the notice about publishing. Audit shows `document.created`.                                                                            |
| T147 | Upload a .docx and an .xlsx: both accepted.                                                                                                                                                                                                                   |
| T148 | Try an .exe, a .docm, an old .xls, a .csv, a text file renamed to .pdf, and a PDF renamed to .docx. Each is refused with a clear message, and nothing is left in the bucket (check the `documents/` folder for stray files).                                  |
| T149 | Try a file over 25 MB: refused before the upload starts.                                                                                                                                                                                                      |
| T150 | Start an upload, then close the tab before it finishes. Next day the `pending/` folder has no stray object, and no document record exists. (Report on this one when you can; it relies on the 1-day cleanup rule.)                                            |
| T151 | With the browser developer tools or a tool of your choice, POST to `/admin/documents/upload/ticket` and `/confirm` as (a) a member with no document permission, (b) a Content Editor asking for kind `financial`, (c) with no Origin header. Each is refused. |
| T152 | Confirm with another member’s ticket id, and with an expired ticket: refused.                                                                                                                                                                                 |
| T153 | Create bylaws, then try to create a second bylaws document: refused with the message pointing to Replace file.                                                                                                                                                |
| T154 | Replace a document’s file twice: versions 2 and 3; the history lists all three with uploader and date, and each downloads with its own file name.                                                                                                             |
| T155 | Edit title, date and description and save; save again with no changes: both succeed. The audit shows `document.edited` with field names only.                                                                                                                 |
| T156 | Publish, then Unpublish: the status changes and the audit shows each; versions are kept.                                                                                                                                                                      |
| T157 | Make a general document "Only these classifications" with none ticked: refused. Tick one and save: it is saved. Switch back to Everyone. Minutes and financial documents show no such option.                                                                 |
| T158 | Filters and search in the list: by title, kind, status and date range; paging works (add a few documents to see it).                                                                                                                                          |
| T159 | Delete a document with three versions: the confirmation states 3 versions; afterwards the record is gone and its files are gone from the bucket; audit shows `document.deleted` with the count.                                                               |
| T160 | The storage-used line matches the total of the stored versions (roughly), and drops after a delete.                                                                                                                                                           |
| T161 | File names with quotes, slashes, accents and a very long name: the stored name is cleaned and shortened, and the download saves a sensible name.                                                                                                              |
| T162 | Download a minutes document and a financial statement from the version table, then look at the audit log: `document.downloaded` rows with id, kind and version, and no title or file name. A general document download writes no such row.                    |
| T163 | Performance: record the load time of Administration → Documents, the time to upload a 10 MB file, and any cold-start times. Also confirm the pages work on a phone-width screen and by keyboard alone.                                                        |

## D. Notes

- The Treasurer role description in an existing database keeps its old wording (the seed only inserts missing rows). It can be edited under Roles.
- A person who manages a kind can see its drafts and every version in Administration even if they do not hold the matching member section. Member-facing pages (Phase 6b) always require the section.

## E. Files this zip replaces

`src/lib/server/db/identity-schema.ts`, `src/lib/server/authz/seed-data.ts`, `seed-data.test.ts`, `admin-area.ts`, `admin-area.test.ts`, `guard.ts`, `src/lib/server/storage/r2.ts`, `src/lib/server/guards.test.ts`, `src/routes/admin/+layout.server.ts`, `src/routes/admin/+layout.svelte`.
