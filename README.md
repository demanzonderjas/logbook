# Logbook

A calm, personal log book: projects, tasks (including repeating ones), notes, books and a daily journal — in one place, for work and life alike.

Live at **https://logbook.puzzel.org** (not indexed by search engines).

- Plain HTML, CSS and JavaScript. No build step.
- Works offline; everything is saved on the device first.
- Syncs between devices through [Supabase](https://supabase.com).
- Installable on iPhone via *Share → Add to Home Screen*.

## Run locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173.

## Set up sync (once)

The Supabase database was created through the **Vercel Marketplace** (Supabase Free Plan) and is connected to the Vercel project. The table, row-level security and live updates come from [`supabase/schema.sql`](supabase/schema.sql), and [`config.js`](config.js) holds the public project URL and publishable key. Open the Supabase dashboard with `vercel integration open supabase logbook`.

Remaining steps:

1. **Allow your web address:** in the Supabase dashboard, *Authentication → URL Configuration*. Set *Site URL* to `https://logbook.puzzel.org` and add `http://localhost:5173` under *Redirect URLs*.
2. **Create your account (once):** open the app → *Settings* (sliders icon) → *First time here? Create your account*. Supabase emails a confirmation link; tap it on any device.
3. **Sign in on each device** with your email and password (iCloud Keychain can remember it).
4. **Keep it yours:** after your account exists, turn off *Authentication → Sign In / Providers → Allow new users to sign up*.

Sign-in uses email + password, so it works with Supabase's default emails (editing email templates needs custom SMTP) and inside the iPhone Home Screen app.

## Deploy

The repository deploys to [Vercel](https://vercel.com) as a static site: every push to `main` goes live at https://logbook.puzzel.org. No build step; framework preset **Other**.

Search engines and crawlers are kept out three ways: an `X-Robots-Tag: noindex` header on every response ([`vercel.json`](vercel.json)), a `robots` meta tag, and a [`robots.txt`](robots.txt) that disallows everything.

## On your iPhone

The iOS app ("Logbook: Life & Work" in App Store Connect and TestFlight, "Logbook" on the Home Screen) wraps the same files with [Capacitor](https://capacitorjs.com) and is installed through TestFlight. It adds reminders for timed to-dos: give a task a time ("Dentist tomorrow at 14:30") and the phone notifies you 15 minutes before (change it per task).

When you're signed in, the server sends reminders as push notifications, so an appointment you add on the laptop reminds you even if the phone app hasn't been opened. Signed out (or without push), the phone schedules them itself from the tasks it knows.

Ship a new build:

```bash
npm install
npm run vendor          # only when supabase-js / Capacitor change
npm run ios:sync        # copy the web files into the iOS project
npm run ios:open        # or build from the command line:
```

```bash
cd ios/App
# bump CURRENT_PROJECT_VERSION (build number) first
xcodebuild -project App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/Logbook.xcarchive \
  -allowProvisioningUpdates archive
xcodebuild -exportArchive -archivePath build/Logbook.xcarchive \
  -exportOptionsPlist ExportOptions.plist -exportPath build/export -allowProvisioningUpdates
```

[`scripts/release.sh`](scripts/release.sh) wraps these steps (`bump`, `sync`, `mac`, `testflight`, `web`). `mac` builds the iPad app for an Apple Silicon Mac ("Designed for iPad") and installs it as `/Applications/Logbook.app`; on a Mac the web view opens at 115% zoom (⌘+ / ⌘− / ⌘0 to change it).

Without the app you can still open https://logbook.puzzel.org in Safari → *Share* → *Add to Home Screen* (no reminders there).

## Reminder push (server)

Every minute the database ([`supabase/push.sql`](supabase/push.sql), via `pg_cron`) looks for reminders that are due, marks them as sent so none goes out twice, and posts them to [`api/send-reminders.js`](api/send-reminders.js) on Vercel (`pg_net`), which delivers them through Apple's push service. Task times are local; each phone reports its time zone.

One-time setup (already done for logbook.puzzel.org):

1. Run `supabase/push.sql` in the Supabase SQL editor.
2. Create an APNs key (Apple Developer → Keys, *Apple Push Notifications service*, Sandbox & Production) and download `AuthKey_<id>.p8`.
3. Generate a shared secret (`openssl rand -hex 32`) and store it in the database: `select vault.create_secret('<secret>', 'logbook_push_secret');`
4. Add to Vercel (Production): `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_P8_BASE64` (`base64 -i AuthKey_<id>.p8`) and `REMINDER_PUSH_SECRET` (the same secret), then redeploy.

Recent deliveries: `select * from net._http_response order by created desc limit 5;` and `select * from public.reminders_sent order by sent_at desc limit 5;`

## Calendar feed (Google / Apple Calendar)

*Settings → Calendar → Get calendar link* gives a secret link to your appointments (tasks with a date and a time) as an `.ics` feed, served by [`api/calendar.js`](api/calendar.js). Add it in Google Calendar (*Other calendars → + → From URL*, or the *Add to Google Calendar* button) or Apple Calendar. It is one-way: Logbook → calendar.

- Repeating appointments repeat in the calendar too; ticked-off ones stay for 90 days, marked ✓.
- Appointments have no length, so each shows as 1 hour.
- Google re-reads subscribed calendars on its own schedule (usually every few hours); that can't be sped up.
- *New link* replaces the token (the old link stops working); *Turn off* removes it.

One-time setup: run [`supabase/calendar.sql`](supabase/calendar.sql) in the Supabase SQL editor. The endpoint uses the same `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as the reminder push.

## How sync works

Every record (project, task, note, day entry) carries the time it was last edited. Changes are pushed a moment after you make them and arrive on your other devices live. When the same item is edited in two places, the newest edit wins. Deletions sync too.
