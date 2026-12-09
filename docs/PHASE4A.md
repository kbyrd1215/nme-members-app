# Phase 4a — Notifications

Members get a notification page and a header indicator. People with the new `notification.send` permission write, edit and withdraw notifications under Administration → Notifications. Recipients are fixed when a notification is sent. Administrators see read **counts**, never who has read.

## A. Steps

1. Unzip over the project.
2. `npm run db:generate` (adds `notification` and `notification_recipient`), review the SQL, then `npm run db:migrate`.
3. `npm run db:seed` (adds the permission `notification.send` and gives it to User Administrator and Content Editor; System Administrator always receives it). Nothing you already configured is changed.
4. `npm run check`, then `npx prettier --write .` and `npm run lint`, then `npm test`.

## B. One change to know about

Content Editor can now send notifications but does not hold `member.view_admin`, which used to be required to enter `/admin`. The administration area now opens for anyone holding **either** `member.view_admin` or `notification.send`; every page and action still checks its own permission (a Content Editor still gets 403 on the Members pages). The header **Admin** link and the **Administration** link on Home go to `/admin`, which sends each person to the first screen they may use. The structural test now accepts `requireAnyPermission(` as well as `requirePermission(` in the admin layout and index.

## C. How it behaves

- **Send:** title (up to 120), plain-text message (up to 2,000), then one of: all active members; selected groups (classifications and/or roles, a person in any ticked group gets it once); selected members (anonymized members are not listed, but still receive "all" and group sends). A second screen shows the exact recipient count; nothing is sent until **Send**.
- **Recipients are a snapshot:** one row per recipient at send time. People who join or are reactivated later do not receive older notifications (a reactivated member keeps what they were already sent).
- **Edit** changes title and message for everyone (shown as "Edited"); the audience cannot change. **Withdraw** hides it from members and from their unread count; the row is kept.
- **Members** open `/notifications` (always allowed): newest first, 20 a page, filters All, Unread, Read. Opening the page marks nothing read; each item has Mark as read / Mark as unread, and there is Mark all as read.
- **Header:** "Notifications" with a count badge; its accessible name is "Notifications, 3 unread". One indexed count query runs per page.
- **Audit:** `notification.sent` (mode and recipient count), `notification.edited` (which fields), `notification.withdrawn`. The message text is never written to the audit log.

## D. Checklist

| #   | Test                                                                                                                                                 | Expected                                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| T65 | Sign in as a member without `notification.send` and open `/admin/notifications`                                                                      | 403, no page content                                                                                                       |
| T66 | As an administrator create a notification to all active members and press **Check recipients**                                                       | Confirmation shows the correct recipient count; nothing sent yet                                                           |
| T67 | Press **Back**, then check again and **Send**                                                                                                        | Appears in the sent list with the right audience, sender, and "0 of N" read                                                |
| T68 | Sign in as a recipient                                                                                                                               | Header shows the unread count; `/notifications` lists it as Unread                                                         |
| T69 | Open `/notifications` and do nothing else                                                                                                            | The item stays unread                                                                                                      |
| T70 | Mark as read; refresh; Mark as unread                                                                                                                | State and header count follow each action                                                                                  |
| T71 | Send two more; Mark all as read; try the filters                                                                                                     | Count 0; All, Unread and Read show the right items                                                                         |
| T72 | Send to one classification only; sign in as a member of the other classification                                                                     | That member does not receive it                                                                                            |
| T73 | Send to one role; then to two selected members                                                                                                       | Only those people receive it; an anonymized member is not in the member list                                               |
| T74 | Edit title and message of a sent notification                                                                                                        | Recipients see the new text marked "Edited"; read state unchanged; audit shows `notification.edited`                       |
| T75 | Withdraw it                                                                                                                                          | Gone from recipients' lists and counts; still listed for administrators as Withdrawn; audit shows `notification.withdrawn` |
| T76 | Create (or reactivate) a member afterwards and look at an earlier "all" notification                                                                 | The new member does not receive it                                                                                         |
| T77 | Send a message containing `<b>bold</b>` and a web address                                                                                            | Shown as literal text; the address is not a link                                                                           |
| T78 | Hand-built POST (as in T46) to `/notifications?/markRead` with another member's notification id, while signed in as a member who was not a recipient | No effect; the other member's state is unchanged                                                                           |
| T79 | Look at the administrator list and detail pages                                                                                                      | Counts only ("31 of 48 read"); no member names                                                                             |
| T80 | Page times with about 50 notifications; note cold start                                                                                              | Record for the performance record                                                                                          |
| T81 | Give a test member the Content Editor role only (no admin role) and sign in                                                                          | Admin link goes to Notifications; Members pages return 403; they can send                                                  |
