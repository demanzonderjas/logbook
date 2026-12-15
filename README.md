# Logbook

A calm, personal log book: projects, tasks (including repeating ones), notes, books and a daily journal — in one place, for work and life alike.

Live at **https://logbook.puzzel.org** (not indexed by search engines).

- Plain HTML, CSS and JavaScript. No build step.
- Works offline; everything is saved on the device first.
- Optional sync between devices through [Supabase](https://supabase.com).
- Installable on iPhone via *Share → Add to Home Screen*.

## Run locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173.

## Set up sync (once)

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (the free plan is plenty).
2. **Create the table:** open *SQL Editor*, paste [`supabase/schema.sql`](supabase/schema.sql), and click *Run*.
3. **Let the email contain a code:** *Authentication → Emails → Templates*. In both **Magic Link** and **Confirm signup**, add a line such as:
   ```
   <p>Your code: <strong>{{ .Token }}</strong></p>
   ```
   (A code works inside the iPhone Home Screen app, where a link would open Safari instead.)
4. **Allow your web addresses:** *Authentication → URL Configuration*. Set *Site URL* to `https://logbook.puzzel.org` and add `http://localhost:5173` under *Redirect URLs*.
5. **Connect the app:** *Project Settings → API*. Copy the **Project URL** and the **anon / publishable key** into [`config.js`](config.js), then commit and push. This key is designed to be public; your data is protected by row-level security. Never use the `service_role` / secret key.
6. **Sign in:** open the app → *Settings* (sliders icon) → enter your email → type the code.
7. **Keep it yours:** after you have signed in on your devices, turn off *Authentication → Sign In / Providers → Allow new users to sign up*.

## Deploy

The repository deploys to [Vercel](https://vercel.com) as a static site: every push to `main` goes live at https://logbook.puzzel.org. No build step; framework preset **Other**.

Search engines and crawlers are kept out three ways: an `X-Robots-Tag: noindex` header on every response ([`vercel.json`](vercel.json)), a `robots` meta tag, and a [`robots.txt`](robots.txt) that disallows everything.

## On your iPhone

Open https://logbook.puzzel.org in Safari → *Share* → *Add to Home Screen*. Open it from the Home Screen and sign in once under *Settings*.

## How sync works

Every record (project, task, note, day entry) carries the time it was last edited. Changes are pushed a moment after you make them and arrive on your other devices live. When the same item is edited in two places, the newest edit wins. Deletions sync too.
