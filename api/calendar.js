// ─────────────────────────────────────────────────────────────
// GET /api/calendar?t=<token>
//
// Your appointments as a calendar feed (.ics). Subscribe to the link in
// Google Calendar (Other calendars → From URL) or Apple Calendar.
// The token is the only key, so the link is secret: create, reset or
// turn it off in the app's Settings (see supabase/calendar.sql).
//
// Environment: SUPABASE_URL + SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY),
// the same as /api/send-reminders.
// ─────────────────────────────────────────────────────────────

import { buildCalendar } from './_ics.js';

const PAGE = 1000;

function db() {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const legacyKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !(secretKey || legacyKey)) return null;
  const headers = secretKey
    ? { apikey: secretKey }
    : { apikey: legacyKey, Authorization: `Bearer ${legacyKey}` };
  return async (path) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { headers });
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
    return r.json();
  };
}

async function records(get, userId, coll, extra = '') {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await get(`records?select=data,updated&user_id=eq.${userId}&coll=eq.${coll}&deleted=eq.false${extra}&order=id&offset=${from}&limit=${PAGE}`);
    out.push(...rows.map((r) => ({ ...r.data, updated: r.data?.updated ?? r.updated })));
    if (rows.length < PAGE) return out;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).send('GET only');
  const token = String(req.query.t || '');
  if (!/^[0-9a-f]{64}$/.test(token)) return res.status(404).send('Not found');

  const get = db();
  if (!get) return res.status(500).send('Not configured');

  try {
    const [feed] = await get(`calendar_feeds?select=user_id,tz&token=eq.${token}`);
    if (!feed) return res.status(404).send('Not found');
    const [tasks, projects] = await Promise.all([
      records(get, feed.user_id, 'tasks', '&data->>time=not.is.null'),
      records(get, feed.user_id, 'projects'),
    ]);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="logbook.ics"');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.status(200).send(buildCalendar(tasks, projects, feed.tz));
  } catch (e) {
    console.error(e);
    return res.status(502).send('Could not load the calendar');
  }
}
