// ─────────────────────────────────────────────────────────────
// Sync with Supabase
//
// • Sign in with email + password (works inside an iPhone Home Screen app,
//   and needs no custom email templates).
// • Local changes are pushed shortly after you make them.
// • Changes from other devices arrive live (Realtime), and on every
//   focus / reconnect / minute as a fallback.
// If config.js is empty the app simply stays local-only.
// ─────────────────────────────────────────────────────────────

import { store } from './store.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const EPOCH = '1970-01-01T00:00:00.000Z';
const OVERLAP_MS = 10_000; // re-read a little history so nothing slips between pulls
const PAGE = 1000;

let client = null;
let channel = null;
let pushTimer = null;
let ticker = null;
let running = null;
let again = false;

// Postgres timestamps have microseconds; keep milliseconds so every browser parses them.
const ms = (ts) => new Date(String(ts).replace(/(\.\d{3})\d+/, '$1')).getTime();

export const sync = {
  configured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY),
  status: 'off', // off | signed-out | syncing | idle | offline | error
  user: null,
  lastSynced: null,
  error: '',
  listeners: new Set(),

  on(fn) { this.listeners.add(fn); },
  set(patch) { Object.assign(this, patch); this.listeners.forEach((f) => f(this)); },
  get cursorKey() { return `logbook:cursor:${this.user?.id}`; },

  async init() {
    if (!this.configured) return;
    try {
      const { createClient } = await import('./vendor/deps.js');
      client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    } catch (e) {
      this.set({ status: 'offline', error: 'Could not load the sync library.' });
      return;
    }

    client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      if (user?.id === this.user?.id) return; // token refreshes etc.
      // Supabase advises not to await other calls inside this callback.
      setTimeout(() => (user ? this.start(user) : this.stop()), 0);
    });
    const { data } = await client.auth.getSession();
    if (!data.session) this.set({ status: 'signed-out' });
    // Tidy the address after arriving from the confirmation email.
    const here = new URL(location.href);
    if (here.searchParams.has('code') || here.searchParams.has('error_description')) {
      here.searchParams.delete('code'); here.searchParams.delete('error'); here.searchParams.delete('error_code'); here.searchParams.delete('error_description');
      history.replaceState(null, '', here.pathname + here.search + here.hash);
    }

    store.onDirty(() => this.schedule());
    window.addEventListener('online', () => this.syncNow());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.syncNow(); });
  },

  async start(user) {
    this.set({ user, status: 'syncing', error: '' });
    await this.syncNow();
    channel = client
      .channel(`records-${user.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'records', filter: `user_id=eq.${user.id}` },
        (p) => { if (p.new?.coll) store.applyRemote([p.new]); })
      .subscribe();
    clearInterval(ticker);
    ticker = setInterval(() => this.syncNow(), 60_000);
  },

  stop() {
    if (channel) { client.removeChannel(channel); channel = null; }
    clearInterval(ticker);
    this.set({ user: null, status: 'signed-out', lastSynced: null });
  },

  /** Push after a short pause, so typing doesn't send a request per key. */
  schedule() {
    if (!this.user) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => this.syncNow(), 1500);
  },

  syncNow() {
    if (!client || !this.user) return Promise.resolve();
    if (running) { again = true; return running; }
    running = (async () => {
      this.set({ status: 'syncing' });
      try {
        if (!localStorage.getItem(this.cursorKey)) await firstSync();
        else { await push(); await pull(); }
        this.set({ status: 'idle', lastSynced: Date.now(), error: '' });
      } catch (e) {
        console.warn('[sync]', e);
        this.set({ status: navigator.onLine ? 'error' : 'offline', error: e?.message || String(e) });
      } finally {
        running = null;
        if (again) { again = false; this.syncNow(); }
      }
    })();
    return running;
  },

  /** First time only. Supabase emails a confirmation link (any device or browser will do). */
  async signUp(email, password) {
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw error;
    return { signedIn: Boolean(data.session) };
  },

  async signIn(email, password) {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },

  async signOut() {
    // Stop server reminders for this phone first (needs the session).
    const token = localStorage.getItem(DEVICE_KEY);
    if (token) {
      try { await client.rpc('unregister_device', { p_token: token }); } catch { /* offline: the server forgets it later */ }
      localStorage.removeItem(DEVICE_KEY);
    }
    await client.auth.signOut();
  },

  /**
   * iOS app: tell the server where to push this account's reminders.
   * Returns true when the server sends them, so the phone can stop scheduling its own.
   */
  async registerDevice(token) {
    if (!client || !this.user) return false;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const { data, error } = await client.rpc('register_device', { p_token: token, p_tz: tz });
    if (error) throw error;
    localStorage.setItem(DEVICE_KEY, token);
    return data === true;
  },

  /** The secret token for this account's calendar feed (see supabase/calendar.sql). `reset` makes a new one. */
  async calendarToken(reset = false) {
    if (!client || !this.user) throw new Error('Sign in first.');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const { data, error } = await client.rpc('calendar_feed_token', { p_tz: tz, p_reset: reset });
    if (error) throw error;
    return data;
  },

  async calendarOff() {
    if (!client || !this.user) throw new Error('Sign in first.');
    const { error } = await client.rpc('calendar_feed_off');
    if (error) throw error;
  },
};

const DEVICE_KEY = 'logbook:push-token';

async function fetchSince(since) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from('records')
      .select('coll,id,data,updated,deleted,server_updated_at')
      .gte('server_updated_at', since)
      .order('server_updated_at').order('coll').order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

function saveCursor(rows, fallback) {
  const last = rows.length ? rows[rows.length - 1].server_updated_at : fallback;
  if (last) localStorage.setItem(sync.cursorKey, last);
}

async function pull() {
  const cursor = localStorage.getItem(sync.cursorKey) || EPOCH;
  const since = new Date(Math.max(0, ms(cursor) - OVERLAP_MS)).toISOString();
  const rows = await fetchSince(since);
  store.applyRemote(rows);
  saveCursor(rows);
}

async function push() {
  const items = store.outbox();
  for (let i = 0; i < items.length; i += 500) {
    const chunk = items.slice(i, i + 500);
    const { error } = await client.rpc('push_records', { items: chunk });
    if (error) throw error;
    store.markSent(chunk);
  }
}

/** First sync on this device: fresh device → take the server's data; otherwise merge both ways. */
async function firstSync() {
  const rows = await fetchSince(EPOCH);
  if (store.data.pristine && rows.length) store.replaceWith(rows);
  else { store.markAll(); store.applyRemote(rows); }
  await push();
  saveCursor(rows, EPOCH);
}
