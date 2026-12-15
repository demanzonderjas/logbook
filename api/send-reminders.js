// ─────────────────────────────────────────────────────────────
// POST /api/send-reminders
//
// Called by the database (pg_cron + pg_net, see supabase/push.sql) when
// reminders are due. Delivers each one as an Apple push notification.
// No dependencies: Node's own http2 and crypto.
//
// Environment (Vercel → Settings → Environment Variables):
//   REMINDER_PUSH_SECRET   shared with the database (vault: logbook_push_secret)
//   APNS_KEY_ID            ID of the APNs key
//   APNS_TEAM_ID           Apple team ID
//   APNS_KEY_P8_BASE64     the AuthKey_<id>.p8 file, base64-encoded
//   SUPABASE_URL + SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)
//                          from the Supabase integration, to forget dead tokens
// ─────────────────────────────────────────────────────────────

import http2 from 'node:http2';
import crypto from 'node:crypto';

const TOPIC = 'org.puzzel.logbook';
const HOSTS = {
  production: 'https://api.push.apple.com',
  sandbox: 'https://api.sandbox.push.apple.com',
};

const b64url = (v) => Buffer.from(v).toString('base64url');

// Apple wants a signed token that is refreshed at most every 20–60 minutes.
let jwt = null;
let jwtAt = 0;
export function providerToken() {
  const now = Math.floor(Date.now() / 1000);
  if (jwt && now - jwtAt < 40 * 60) return jwt;
  const pem = Buffer.from(process.env.APNS_KEY_P8_BASE64 || '', 'base64').toString('utf8');
  const key = crypto.createPrivateKey(pem);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: process.env.APNS_KEY_ID }));
  const claims = b64url(JSON.stringify({ iss: process.env.APNS_TEAM_ID, iat: now }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  jwt = `${head}.${claims}.${b64url(sig)}`;
  jwtAt = now;
  return jwt;
}

function send(session, token, payload, collapseId) {
  return new Promise((resolve) => {
    const req = session.request({
      ':method': 'POST',
      ':path': `/3/device/${token}`,
      authorization: `bearer ${providerToken()}`,
      'apns-topic': TOPIC,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600), // a late reminder is useless
      'apns-collapse-id': collapseId,
      'content-type': 'application/json',
    });
    let status = 0;
    let data = '';
    req.setEncoding('utf8');
    req.on('response', (h) => { status = Number(h[':status']); });
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      let reason = '';
      try { reason = JSON.parse(data).reason || ''; } catch { /* empty body on success */ }
      resolve({ status, reason });
    });
    req.on('error', (e) => resolve({ status: 0, reason: e.message }));
    req.setTimeout(10_000, () => { req.close(); resolve({ status: 0, reason: 'timeout' }); });
    req.end(JSON.stringify(payload));
  });
}

function authorized(req) {
  const secret = process.env.REMINDER_PUSH_SECRET || '';
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!secret || given.length !== secret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

// Forget phones Apple no longer knows, and remember which ones are dev builds.
async function tidy(stale, moved) {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const legacyKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !(secretKey || legacyKey)) return;
  const headers = secretKey
    ? { apikey: secretKey, 'Content-Type': 'application/json' }
    : { apikey: legacyKey, Authorization: `Bearer ${legacyKey}`, 'Content-Type': 'application/json' };
  const at = (token) => `${url}/rest/v1/devices?token=eq.${encodeURIComponent(token)}`;
  await Promise.all([
    ...stale.map((t) => fetch(at(t), { method: 'DELETE', headers }).catch(() => {})),
    ...moved.map((m) => fetch(at(m.token), { method: 'PATCH', headers, body: JSON.stringify({ env: m.env }) }).catch(() => {})),
  ]);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });

  const items = Array.isArray(req.body?.reminders) ? req.body.reminders : [];
  const sessions = {};
  const session = (env) => (sessions[env] ||= http2.connect(HOSTS[env]));
  const results = [];
  const stale = [];
  const moved = [];

  try {
    for (const r of items) {
      const token = String(r.token || '').toLowerCase();
      if (!/^[0-9a-f]{32,512}$/.test(token)) { results.push({ status: 0, reason: 'InvalidToken' }); continue; }
      const payload = {
        aps: { alert: { title: String(r.title || 'Reminder'), body: String(r.body || '') }, sound: 'default', 'thread-id': 'reminders' },
        hash: '#/today',
        taskId: r.task_id,
      };
      const collapseId = String(r.task_id || '').slice(0, 64) || undefined;

      // TestFlight/App Store phones use production, Xcode builds use sandbox; try the other on a mismatch.
      let env = r.env === 'sandbox' ? 'sandbox' : 'production';
      let out = await send(session(env), token, payload, collapseId);
      if (out.status === 400 && out.reason === 'BadDeviceToken') {
        env = env === 'production' ? 'sandbox' : 'production';
        out = await send(session(env), token, payload, collapseId);
        if (out.status === 200) moved.push({ token, env });
      }
      if (out.status === 410 || (out.status === 400 && out.reason === 'BadDeviceToken')) stale.push(token);
      results.push({ status: out.status, reason: out.reason || undefined });
    }
  } finally {
    Object.values(sessions).forEach((s) => s.close());
  }

  await tidy(stale, moved);
  res.status(200).json({ sent: results.filter((x) => x.status === 200).length, results });
}
