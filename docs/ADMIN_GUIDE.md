# Administrator guide

For board members and administrators of the North Mississippi Endurance members site. What you can see under **Admin** depends on the roles you hold; if a link or button below is missing, you do not have that permission. Ask a System Administrator.

Address: https://members.northmississippiendurance.org. Help: admin@northmississippiendurance.com.

## Basics

- **Sign in** with your email, your password and the 6-digit code from your authenticator app. Keep your backup codes somewhere safe (each works once).
- **Admin** is in the bar at the top. Its own bar lists the areas you may use.
- After you save, upload or remove something, a green message appears at the top of the page and is read out by a screen reader. A red message means nothing was saved; read it, fix the form and try again.
- Everything important you do is recorded in the **Audit log** (who, what, when). It never records the text of articles, messages or documents.

## Members

### Add a member

1. Admin, **Members**, then the **New member** button.
2. Fill in first name, last name, email address and **Date joined the club** (the date they became a member, not today's date).
3. Pick the **Classification** (for example General Member) and, if needed, **Roles**. Roles you may not grant are greyed out.
4. Click **Create and send invitation**. The member gets an email with a link, valid for 72 hours, to choose their own password and set up two-factor sign-in.

- If the link expired or the email was lost: open the member and click **Resend invitation**.

### Change a classification

Admin, Members, the member, **Classification**, choose the new one, **Save classification**. A classification decides which sections of the site someone sees (for example whether they see the Forum). It is not the same as a role.

### Give or remove roles

Open the member, tick or untick the roles, **Save roles**. Roles carry permissions (what someone may do). Roles and permissions themselves are edited under Admin, **Roles & permissions** (System Administrators only).

### Deactivate, reactivate, delete

- **Deactivate**: the member can no longer sign in, their sessions end, and their permission to be contacted is switched off. Their history stays. Use this when someone leaves.
- **Reactivate** brings the account back; contact permissions stay off until the member turns them on.
- **Delete this account** works only for someone who has no history (for example an invitation sent by mistake). Otherwise use Deactivate or **Show as anonymous**.
- You cannot deactivate or delete yourself, and the last active System Administrator cannot be deactivated.

### Lost authenticator

A member who lost their phone or authenticator app: open the member and click **Reset two-factor**. They are signed out everywhere, get an email, and set up two-factor again at their next sign-in. You cannot reset your own; ask another System Administrator. Members who still have backup codes can use "Use a backup code instead" on the sign-in screen.

### Anonymous and exceptions

- **Show as anonymous** hides a member's name wherever the site shows names (forum, races, directory); **Show under their own name again** reverses it.
- Under the member's access section, **Grant access** gives one person access to a section their classification does not include, with a written reason, and **Remove** takes it away. These are recorded in the audit log.

## News and Blog

1. Admin, **News and Blog**, then **New news item** or **New blog post**.
2. Type the title and the text. Use **Preview the text** to see it as members will. Text uses simple formatting (headings, lists, links); the help beside the box lists it.
3. **Save as draft** keeps it private; **Save and publish** makes it visible to members at once.
4. To add a picture, open the article and use the cover photograph section; write a short description of the picture (for people using screen readers) and **Save description**.
5. **Unpublish** hides it again; **Delete article** removes it for good.

## Events and Races

- Admin, **Events**: create an event, then **Publish** (members see it on the calendar) or **Unpublish**. **Create copy** duplicates an event for a repeat.
- **Event types** and **Race types** are the lists people choose from. Add a type, or **Retire this type** so it is no longer offered (old events keep it); **Restore this type** brings it back.

## Forum

Admin, **Forum**: **Add a forum category**, then choose which classifications and roles may view and post. **A new category is visible to nobody until you choose who can view it.** **Retire this category** stops it accepting posts but keeps it; **Restore this category** brings it back. Moderating posts is done in the forum itself with the moderator links on each post ("Edit as moderator", remove).

## Notifications

Admin, **Notifications**, new notification: write the title and message, choose who receives it, click **Check recipients** to see how many people that is, then **Send**. A sent notification can be corrected (**Save changes**) or **Withdraw notification**.

## Documents

Admin, **Documents**: **Upload and save draft** (PDF, Word or Excel files only), check it, then **Publish**. **Upload new version** replaces the file and keeps the older version. Documents are private: members open them through short-lived links, and only the right audience sees each one (board minutes, financial statements, club documents).

## Sponsors and Quotes

- **Sponsors**: add a sponsor with its website and logo; **Move up** and **Move down** change the order; **Hide this sponsor** takes it off the page without deleting it.
- **Quotes**: the line shown on the dashboard. **Add quote**, **Switch off** to rest one, **Delete** to remove.

## Audit log

Admin, **Audit log**. Filter by action, who did it, what it was done to, and dates. Look here after any surprise ("who changed this?"). Audit entries are kept permanently (error logs are cleared after 90 days).

## When something goes wrong

- A page says "Something went wrong" with a reference code: send the code to admin@northmississippiendurance.com. The code finds the exact error.
- A member cannot sign in: check Admin, Members: is the account **Active**? If they lost the authenticator, reset it (above). If they forgot the password, they use "Forgot password" on the sign-in page.
- The site is down or backups failed: see RUNBOOK.md (restore, roll back, alerts).
