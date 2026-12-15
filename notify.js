// ─────────────────────────────────────────────────────────────
// Reminders for timed to-dos (iOS app only)
//
// The phone schedules real iOS notifications for every open task that
// has a date, a time and a reminder. The list is rebuilt whenever tasks
// change, here or through sync, so appointments added on the laptop get
// their reminders as soon as the phone app has synced.
// iOS keeps at most 64 pending notifications per app; we use the next 60.
// ─────────────────────────────────────────────────────────────

import { store } from './store.js';

const MAX = 60;
let LN = null;
let timer = null;

const isNative = () => Boolean(window.Capacitor?.isNativePlatform?.());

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
  ({ LocalNotifications: LN } = await import('./vendor/deps.js'));
  store.subscribe(schedule);
  store.onDirty(schedule);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
  // Tapping a reminder opens Today.
  LN.addListener('localNotificationActionPerformed', () => { location.hash = '#/today'; });
  schedule();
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
  }

  const { notifications: pending } = await LN.getPending();
  if (pending.length) await LN.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
  if (!due.length) return;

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
