# My Calendar

A mobile-first shared calendar with separate **Work** and **Personal** modes. It uses a Google Calendar-inspired month layout, includes ISO week numbers, and needs no login or account.

## Included

- Work and Personal calendars, plus a read-only Work Estimate view for planning annual leave
- Monthly Personal checklist with House, Kids / School, Personal, and Other groups, notes, completion filters, and undo delete
- Sunday-first month grid with week numbers
- Work-roster screenshot or IVU.plan PDF import with an editable review before saving
- Automatic Early, Late, Night, RD, extension `(EX)`, and RDOT mapping
- Distinct Early, Late, Night, and RD colors in the calendar, agenda, and search
- Consecutive matching shifts join into one continuous ES, LS, NS, or RD bar
- Scrollable monthly Work summary for all Night shifts, extensions, and RDOT
- Tap Early, Late, Night or Rest in the Work summary to highlight those dates. Tap again or choose **Show all** to clear the highlight. Extensions and RDOT are counted under their base shift.
- Expected salary forecast using the monthly Night allowance and overtime hours, hidden by default behind an eye toggle
- Received salary panel below the Work summary: July work records August pay (including December → January), with Short, Match, or Exceed and the difference
- Received salary and its expected-salary snapshot saved to shared D1 storage, with offline retry and protection against conflicting edits from another device
- Work salary calculator for manual salary, Extension-day, and RDOT-day estimates
- Add, edit, search, and delete events
- Search the active calendar by title or note. **Show more** reveals older or later matches beyond the first 12 results.
- Inclusive multi-day all-day events, overnight roster shifts, and notes
- Swipe left or right to change months, or tap the centered month to use the device picker
- Light appearance on desktop, mobile, and the installed app
- JSON backup and restore
- Automatic public shared sync across normal, private/incognito, and other browsers
- Installable mobile web app with offline app-shell support
- Responsive layout for phones, tablets, and desktop

## Important: this is a public shared calendar

Events are cached in the browser so the calendar keeps working offline. With the D1 binding configured, the app automatically loads and saves one shared calendar. Open the normal site URL in any browser, including private/incognito mode, to see the same events—no setup link is required.

Anyone with the site URL can view, add, edit, or delete every Work and Personal event, and can download, rename, or delete shared roster originals. There is no login or per-user calendar. Use this mode only when that public access is acceptable.

Received salary records use the same public sharing model: **anyone with the site URL can view or change them**. The eye buttons hide amounts on screen only; they are not access control.

## Plan annual leave with Work Estimate

Open **Work Estimate** beside **Work**. The calendar shows saved Work shifts with solid borders and estimated shifts with dashed borders. Tap a day to see its hours. **Forecast from** takes you to the day after the latest shift or rest day used for the estimate.

Select **Pick dates** and tap the first and last days of leave. Tap the same day twice for a single day. You can also enter the two dates directly or choose a saved **AL** or **Annual leave** entry from Work. The calendar marks the range and keeps the underlying shifts visible. It shows your last duty before leave and your first duty back, skipping rest days and other recorded leave. A warning flags overnight duties that finish on your first day off. Select either duty to see it on the calendar.

The 24-day rotation follows six Early shifts, two rest days, six Night shifts, two rest days, six Late shifts and two rest days. It continues through leave. The app compares the latest 36 usable Work dates with the cycle. If no single start day fits well, open the rotation settings and choose the first of six Early shifts. **Use automatic rotation** restores the estimate from Work. Check IVU for confirmed duties and changes such as swaps and overtime.

Your preview dates and optional rotation change stay in this browser. **Clear preview** removes the draft. Estimates never change shared calendar entries, backups or salary calculations, and picking dates does not submit a leave request.

## Use the Personal checklist

Tap either color in the progress bar to see Done or Pending tasks. Tap the same segment again to return to All. The bar always shows progress for the entire month.

Switch to **Personal** and scroll below the calendar to the checklist for the displayed month. Use **Add task** to choose a category, enter a task, and optionally add a note. Tick the circle to mark a task Done, tap the pencil to edit, or delete and use **Undo** to restore it. All, Pending, and Done filters include category completion counts. Change the calendar month to open another month's list.

Checklist tasks use the same public shared access as calendar events. They save automatically in separate monthly rows in the existing D1 `calendars` table; no new binding or migration is needed. Offline changes are kept on the device and retried when you reconnect or reopen the app. Changes to different tasks or fields are merged; when the same field changes on multiple devices, the last successful save wins. Deleted tasks stay deleted when a stale device syncs, unless restored with Undo. Wait for **Saved online** before switching devices. Calendar event backups and event deletion do not include checklist tasks.

## Record received salary

Open a Work month and scroll below its summary to **Salary received**. July 2026 shows **August 2026** pay. Enter the amount in SAR. Valid amounts are kept on this device immediately and sync automatically after a brief pause in typing, when you leave the field, or when you change months. The panel compares amounts to the nearest halala and shows **Short**, **Match**, or **Exceed**. Tap the amount field to correct a record; there are no Save or Retry buttons. Blank or invalid input leaves the last valid amount unchanged.

Each record saves the expected forecast at the time of saving, so another device shows the same comparison even if its local salary settings differ. Later roster or salary-setting changes do not silently rewrite a saved comparison; re-enter the amount to use the current forecast.

Wait for **Saved online · available on other devices** before closing the page or switching devices. Offline entries are queued on this device and retried on reconnect, reopening the app, or every 15 seconds while visible. A conflicting edit from another device is kept for review instead of overwritten. Salary records use separate rows in the existing D1 `calendars` table; no new binding or migration is needed, and event sync cannot erase them. JSON event backups do not include salary records.

Roster screenshots and PDFs are read in your browser to detect shifts. With the R2 binding configured, each original is also saved in the shared roster archive so it can be downloaded from another device. Re-importing the same month replaces only that month’s earlier roster-import events, while manual Work events and all Personal events remain.

Use **Menu → Download backup** occasionally as an extra recovery copy.

## Upload to GitHub

1. Extract the ZIP file on your computer.
2. Create a new empty GitHub repository.
3. Upload the **extracted files and folders** to the repository root. Do not upload only the ZIP as one file.
4. Commit the uploaded files.

The repository root should contain `app`, `public`, `package.json`, and this README.

## Connect to Cloudflare Pages

Create a new Pages project from the GitHub repository and use these settings:

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist/client` |
| Root directory | `/` |
| Node version | `22.23.2` |

The project includes `.node-version`, but setting the Cloudflare environment variable `NODE_VERSION` to `22.23.2` is also safe.

After Cloudflare finishes the first deployment, open the Pages URL on your phone. In Safari or Chrome, use **Add to Home Screen** if you want it to behave more like an app.

## Configure automatic shared sync and roster files on Cloudflare Pages

The calendar continues to work from its offline browser cache when this setup is omitted, but browsers cannot share events. To enable automatic shared sync:

1. In Cloudflare, create a D1 database named `pika-calendar`.
2. Open the database console and run the SQL from the generated file in `drizzle/`.
3. In the Pages project, add a **D1 database binding** named `DB` for Production and Preview, pointing to that database.
4. Create an R2 bucket named `pika-calendar-rosters`.
5. In the Pages project, add an **R2 bucket binding** named `BUCKET` for Production and Preview, pointing to that bucket.
6. Redeploy the Pages project so the root `functions/` directory is activated.

Cloudflare Pages discovers the routes in `functions/api/` automatically. Do not move `functions/` into `dist/client`.

## Use automatic shared sync

1. Redeploy the Pages project after adding the `DB` and `BUCKET` bindings.
2. Open the normal calendar URL on the browser that already has your roster. Existing device events and saved roster originals are copied into shared storage once.
3. Open that same normal URL on another phone or in private/incognito mode. Shared events and downloadable roster files load automatically.

## Run locally (optional)

Requires Node.js 22.23.2.

```bash
npm install
npm run dev
```

Open the local address shown in the terminal.

## Verify a production build

```bash
npm test
```

The generated static site is written to `dist/client`.

## Import a Work roster

1. Switch to **Work**.
2. Tap **Import roster** in the toolbar or **Menu → Import roster file**.
3. Choose the full monthly roster screenshot with the month title visible, or an exported IVU.plan monthly duty-schedule PDF.
4. Review every detected day. Correct any highlighted item with its shift picker.
5. Tap **Import days**.

Every uploaded PDF or image is saved both on the device and in the shared roster archive. The menu shows the latest three originals; select **View all files** to open the complete archive, grouped by year. Nothing is deleted automatically. From the archive, you can download, rename, or delete any original on another phone, browser, or installed copy of the app. Existing device-only originals are uploaded to the shared archive when the Work menu is opened.

Supported input formats:

- IVU.plan Portal monthly duty-schedule PDF with selectable text
- PNG, JPG, or WebP full-month roster screenshot

Supported roster codes and output:

| Source code | Calendar title | Time |
| --- | --- | --- |
| `E3-DC` | Early | 07:00–15:30 |
| `L3-DC` | Late | 15:00–23:30 |
| `N3-DC` | Night | 23:00–07:30 next day |
| `WR` | RD | All day |
| `E EX`, `L EX`, `N EX` | Early/Late/Night `(EX)` | Uses the matching start-or-finish extension |
| `E RD`, `L RD`, `N RD` | Early/Late/Night RDOT | Uses the normal shift time |
