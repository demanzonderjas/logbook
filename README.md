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

Open https://logbook.puzzel.org in Safari → *Share* → *Add to Home Screen*. Open it from the Home Screen and sign in once under *Settings*.

## How sync works

Every record (project, task, note, day entry) carries the time it was last edited. Changes are pushed a moment after you make them and arrive on your other devices live. When the same item is edited in two places, the newest edit wins. Deletions sync too.
