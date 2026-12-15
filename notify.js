// ─────────────────────────────────────────────────────────────
// Reminders for timed to-dos (iOS app only)
//
// Signed in: the server sends every reminder as a push notification
// (supabase/push.sql + api/send-reminders.js), so an appointment added on
// the laptop reminds you even if the phone app hasn't been opened.
//
// Not signed in, or push unavailable: the phone schedules the reminders
// itself, as local notifications, from the tasks it knows about.
// Never both, so a reminder never arrives twice.
// iOS keeps at most 64 pending local notifications per app; we use 60.
// ─────────────────────────────────────────────────────────────

import { store } from './store.js';
import { sync } from './sync.js';

const MAX = 60;
const PUSH_KEY = 'logbook:push'; // '1' while the server sends this phone's reminders
let LN = null;
let PN = null;
let timer = null;
let pushOn = localStorage.getItem(PUSH_KEY) === '1';
let userId = null;

const isNative = () => Boolean(window.Capacitor?.isNativePlatform?.());

/** True when reminders come from the server for this phone. */
export const pushActive = () => pushOn && Boolean(sync.user);

/** When a task's reminder should fire, as a timestamp (or null). */
export const reminderAt = (t) =>
  !t.done && t.due && t.time && t.remind != null
    ? new Date(`${t.due}T${t.time}`).getTime() - t.remind * 60_000
    : null;

/** Stable positive 31-bit id per task, as iOS wants numbers. */
const nid = (taskId) => {
  let h = 7;
  for (const c of taskId) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (Math.abs(h) % 2_147_483_646) + 1;
};

const whenText = (t) => {
  if (!t.remind) return `Now · ${t.time}`;
  if (t.remind >= 1440) return `Tomorrow at ${t.time}`;
  if (t.remind >= 60) return `In ${t.remind / 60} hour${t.remind === 60 ? '' : 's'} · ${t.time}`;
  return `In ${t.remind} minutes · ${t.time}`;
};

export async function initNotifications() {
  if (!isNative()) return;
  ({ LocalNotifications: LN, PushNotifications: PN } = await import('./vendor/deps.js'));
  store.subscribe(schedule);
  store.onDirty(schedule);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });

  // Tapping a reminder opens Today.
  LN.addListener('localNotificationActionPerformed', () => { location.hash = '#/today'; });
  PN.addListener('pushNotificationActionPerformed', (a) => { location.hash = a.notification?.data?.hash || '#/today'; });

  // iOS hands out a push token; give it to the server for this account.
  PN.addListener('registration', async ({ value }) => {
    try { setPush(await sync.registerDevice(value)); }
    catch (e) { console.warn('[push]', e?.message || e); schedule(); } // keep the last known state
  });
  PN.addListener('registrationError', (e) => { console.warn('[push]', e?.error); setPush(false); });

  // Signing in or out switches between server and phone reminders.
  sync.on(() => {
    const id = sync.user?.id || null;
    if (id === userId) return;
    userId = id;
    if (id) registerPush(); else setPush(false);
    schedule();
  });

  schedule();
}

function setPush(on) {
  pushOn = on;
  if (on) localStorage.setItem(PUSH_KEY, '1'); else localStorage.removeItem(PUSH_KEY);
  schedule();
}

/** Ask iOS for a push token, once notifications are allowed and someone is signed in. */
async function registerPush() {
  if (!PN || !sync.user) return;
  try {
    const perm = await PN.checkPermissions();
    if (perm.receive === 'granted') await PN.register();
  } catch (e) { console.warn('[push]', e?.message || e); }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => run().catch((e) => console.warn('[reminders]', e)), 1200);
}

async function run() {
  const now = Date.now() + 5_000;
  const due = store.all('tasks')
    .map((t) => ({ t, at: reminderAt(t) }))
    .filter((x) => x.at && x.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX);

  let perm = await LN.checkPermissions();
  if (perm.display !== 'granted') {
    if (!due.length || perm.display === 'denied') return;
    perm = await LN.requestPermissions(); // asked once, when the first reminder is needed
    if (perm.display !== 'granted') return;
    registerPush(); // now that notifications are allowed
  }

  const { notifications: pending } = await LN.getPending();
  if (pending.length) await LN.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
  if (!due.length || pushActive()) return; // nothing to do, or the server sends them

  await LN.schedule({
    notifications: due.map(({ t, at }) => ({
      id: nid(t.id),
      title: t.title || 'Reminder',
      body: whenText(t),
      schedule: { at: new Date(at), allowWhileIdle: true },
      extra: { taskId: t.id },
    })),
  });
}
