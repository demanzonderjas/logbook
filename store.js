// ─────────────────────────────────────────────────────────────
// Logbook data store
//
// Local-first: everything lives in localStorage on this device, so the
// app works offline. Every change is also put in an "outbox" that
// sync.js sends to Supabase; changes from other devices come back in
// through applyRemote(). Each record carries an `updated` time, and the
// newest edit of a record wins. Deletions are kept as tombstones so they
// sync too.
// ─────────────────────────────────────────────────────────────

const KEY = 'logbook:v1';
const OUTBOX = 'logbook:outbox';
const COLLS = ['projects', 'tasks', 'notes'];

export const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);

export const todayStr = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

export const addDays = (s, n) => {
  const d = new Date(s + 'T12:00');
  d.setDate(d.getDate() + n);
  return todayStr(d);
};

/** Same day n months later; the 31st becomes the last day of a shorter month. */
export const addMonths = (s, n) => {
  const d = new Date(s + 'T12:00'), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return todayStr(d);
};

/**
 * The next round of a repeating task after `from`.
 * Monthly repeats (repeatMonths) keep their day of the month, counted from `anchor` (the old due date):
 * rent due on the 1st stays on the 1st even when you pay it late. `repeat` stays a day count (30 per month),
 * so older versions of the app still repeat it roughly monthly.
 */
export const nextDue = (t, from = todayStr(), anchor = from) => {
  if (!(t.repeatMonths > 0)) return addDays(from, t.repeat);
  let d = addMonths(anchor || from, t.repeatMonths);
  while (d <= from) d = addMonths(d, t.repeatMonths);
  return d;
};

const empty = () => ({
  version: 1,
  projects: [],
  tasks: [],
  notes: [],
  days: {},
  tombstones: [],
  settings: { theme: 'auto' },
});

function seed() {
  const now = Date.now();
  const t = todayStr();
  const data = empty();
  data.pristine = true; // untouched sample data: replaced by your synced data on first sign-in
  const pid = uid();
  data.projects.push({
    id: pid, name: 'Logbook itself', color: 'sage',
    description: 'Making this a lovely place to work and think.',
    status: 'active', created: now, updated: now,
  });
  const task = (title, extra = {}) => ({
    id: uid(), title, done: false, projectId: null, due: null, notes: '', repeat: null,
    created: now, updated: now, ...extra,
  });
  data.tasks.push(
    task('Write the first day log entry', { due: t }),
    task('Read for 30 minutes', { due: t, repeat: 1 }),
    task('Decide how to sync laptop and phone', { projectId: pid }),
    task('Try the ⌘K search', { projectId: pid, due: addDays(t, 1) }),
  );
  data.notes.push(
    {
      id: uid(), kind: 'note', title: 'Welcome to your logbook', projectId: pid, tags: ['start'],
      body: [
        'A quiet place for everything at once: projects, to-dos, notes, books and a daily log.',
        '',
        '## A few things to know',
        '- **Today** shows what is due and a page to write about your day',
        '- **Projects** hold tasks and notes together, work or play — no difference',
        '- **Notes** can be plain notes, ideas or books (with author, status and rating)',
        '- Tasks can repeat: type *water the plants every 3 days*, or set it in the task\'s ⋯ menu',
        '- Press **⌘K** to search everything',
        '',
        'Notes support light formatting: `**bold**`, `*italic*`, `- lists`, `- [ ] checkboxes`, `## headings` and `> quotes`.',
        '',
        '> Sign in under *Settings* to sync between your laptop and phone.',
      ].join('\n'),
      created: now, updated: now,
    },
    {
      id: uid(), kind: 'book', title: 'Four Thousand Weeks', author: 'Oliver Burkeman',
      bookStatus: 'reading', rating: 0, projectId: null, tags: ['time'],
      body: 'Notes and favourite ideas go here as you read.',
      created: now - 1000, updated: now - 1000,
    },
  );
  return data;
}

const keyOf = (coll, id) => `${coll}:${id}`;
const splitKey = (k) => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; };

class Store {
  constructor() {
    this.listeners = new Set();
    this.dirtyListeners = new Set();
    this.load();
  }

  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* fresh start */ }
    this.data = d ? { ...empty(), ...d } : seed();
    try { this.dirty = new Set(JSON.parse(localStorage.getItem(OUTBOX)) || []); } catch { this.dirty = new Set(); }
    if (!d) this.persist();
  }

  persist() {
    this.data.savedAt = Date.now();
    localStorage.setItem(KEY, JSON.stringify(this.data));
  }

  saveOutbox() { localStorage.setItem(OUTBOX, JSON.stringify([...this.dirty])); }

  /** Listeners get 'local' (a change made here) or 'remote' (arrived from sync). */
  emit(src) { this.listeners.forEach((f) => f(src)); }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  onDirty(fn) { this.dirtyListeners.add(fn); }

  /** Save; `silent` skips re-rendering (used while typing). */
  commit(silent = false) {
    this.persist();
    if (!silent) this.emit('local');
  }

  markDirty(coll, id) {
    this.data.pristine = false;
    this.dirty.add(keyOf(coll, id));
    this.saveOutbox();
    this.dirtyListeners.forEach((f) => f());
  }

  all(coll) { return this.data[coll]; }
  get(coll, id) { return COLLS.includes(coll) ? this.data[coll].find((r) => r.id === id) : undefined; }

  add(coll, rec, silent = false) {
    const now = Date.now();
    const r = { id: uid(), created: now, updated: now, ...rec };
    this.data[coll].unshift(r);
    this.markDirty(coll, r.id);
    this.commit(silent);
    return r;
  }

  patch(coll, id, changes, silent = false) {
    const r = this.get(coll, id);
    if (!r) return;
    Object.assign(r, changes, { updated: Date.now() });
    this.markDirty(coll, id);
    this.commit(silent);
    return r;
  }

  remove(coll, id, silent = false) {
    this.data[coll] = this.data[coll].filter((r) => r.id !== id);
    this.data.tombstones.push({ coll, id, at: Date.now() });
    this.markDirty(coll, id);
    this.commit(silent);
  }

  day(date) { return this.data.days[date] || { body: '' }; }
  setDay(date, body) {
    this.data.days[date] = { body, updated: Date.now() };
    this.markDirty('days', date);
    this.commit(true);
  }

  // Theme etc. are per device and never synced.
  setting(k, v) {
    if (v === undefined) return this.data.settings[k];
    this.data.settings[k] = v;
    this.commit();
  }

  // ── Repeating tasks ─────────────────────────────────────────
  /** Tick a task on/off. A repeating task schedules its next round when done. */
  toggleTask(id) {
    const t = this.get('tasks', id);
    if (!t) return;
    if (!t.done) {
      let nextId = null;
      // Progress tasks repeat as check-ins (see logProgress); ticking one off means you're done tracking it.
      if (t.repeat > 0 && !t.progress) {
        const next = this.add('tasks', {
          title: t.title, done: false, projectId: t.projectId, notes: t.notes, repeat: t.repeat, repeatMonths: t.repeatMonths || null, time: t.time || null, remind: t.remind ?? null,
          due: nextDue(t, todayStr(), t.due),
        }, true);
        nextId = next.id;
      }
      this.patch('tasks', id, { done: true, doneAt: Date.now(), nextId });
    } else {
      // Undo: take back the next round if it hasn't been touched.
      const next = t.nextId && this.get('tasks', t.nextId);
      if (next && !next.done && next.updated === next.created) this.remove('tasks', next.id, true);
      this.patch('tasks', id, { done: false, doneAt: null, nextId: null });
    }
  }

  // ── Progress tasks ──────────────────────────────────────────
  /** Record a reading (one per day; a second one that day replaces it). A check-in rhythm moves the due date on. */
  logProgress(id, value, date = todayStr()) {
    const t = this.get('tasks', id);
    if (!t?.progress) return;
    const log = (t.progress.log || []).filter((e) => e.d !== date);
    log.push({ d: date, v: value });
    log.sort((a, b) => a.d.localeCompare(b.d));
    const changes = { progress: { ...t.progress, log } };
    if (t.repeat > 0 && date >= (log[log.length - 1].d)) changes.due = nextDue(t, date);
    this.patch('tasks', id, changes);
  }

  removeReading(id, date) {
    const t = this.get('tasks', id);
    if (!t?.progress) return;
    this.patch('tasks', id, { progress: { ...t.progress, log: (t.progress.log || []).filter((e) => e.d !== date) } });
  }

  // ── Sync support ────────────────────────────────────────────
  /** Everything changed here that the server hasn't confirmed yet. */
  outbox() {
    const tombs = new Map(this.data.tombstones.map((t) => [keyOf(t.coll, t.id), t.at]));
    const items = [];
    for (const key of [...this.dirty]) {
      const [coll, id] = splitKey(key);
      const rec = coll === 'days' ? this.data.days[id] : this.get(coll, id);
      if (rec) items.push({ coll, id, data: rec, updated: rec.updated || 0, deleted: false });
      else if (tombs.has(key)) items.push({ coll, id, data: null, updated: tombs.get(key), deleted: true });
      else this.dirty.delete(key);
    }
    return items;
  }

  /** Clear items the server accepted — unless they were edited again meanwhile. */
  markSent(items) {
    for (const it of items) {
      const rec = it.coll === 'days' ? this.data.days[it.id] : this.get(it.coll, it.id);
      const same = it.deleted ? !rec : rec && (rec.updated || 0) === it.updated;
      if (same) this.dirty.delete(keyOf(it.coll, it.id));
    }
    this.saveOutbox();
  }

  /** Merge rows from the server. The newest edit of each record wins. */
  applyRemote(rows) {
    if (!rows?.length) return false;
    const tombs = new Map(this.data.tombstones.map((t) => [keyOf(t.coll, t.id), t.at]));
    const touched = new Set();
    let changed = false;
    for (const { coll, id, data, updated, deleted } of rows) {
      const key = keyOf(coll, id);
      if (coll === 'days') {
        const cur = this.data.days[id];
        if (cur && (cur.updated || 0) >= updated) continue;
        if (deleted || !data) delete this.data.days[id];
        else this.data.days[id] = { body: data.body || '', updated };
      } else if (COLLS.includes(coll)) {
        const arr = this.data[coll];
        const idx = arr.findIndex((r) => r.id === id);
        const curUpdated = idx >= 0 ? arr[idx].updated || 0 : tombs.get(key) ?? -1;
        if (curUpdated >= updated) continue;
        if (deleted || !data) {
          if (idx < 0) continue;
          arr.splice(idx, 1);
        } else {
          const rec = { ...data, id, updated };
          if (idx >= 0) arr[idx] = rec; else arr.push(rec);
          touched.add(coll);
        }
      } else continue;
      this.dirty.delete(key);
      changed = true;
    }
    touched.forEach((c) => this.data[c].sort((a, b) => (b.created || 0) - (a.created || 0)));
    if (changed) { this.saveOutbox(); this.persist(); this.emit('remote'); }
    return changed;
  }

  /** First sign-in on a fresh device: drop the sample data, take the server's. */
  replaceWith(rows) {
    Object.assign(this.data, { projects: [], tasks: [], notes: [], days: {}, tombstones: [], pristine: false });
    this.dirty.clear();
    this.saveOutbox();
    if (!this.applyRemote(rows)) { this.persist(); this.emit('remote'); }
  }

  /** Queue everything for upload (first sync of a device that has real data). */
  markAll() {
    COLLS.forEach((c) => this.data[c].forEach((r) => this.dirty.add(keyOf(c, r.id))));
    Object.keys(this.data.days).forEach((d) => this.dirty.add(keyOf('days', d)));
    this.data.tombstones.forEach((t) => this.dirty.add(keyOf(t.coll, t.id)));
    this.saveOutbox();
    this.dirtyListeners.forEach((f) => f());
  }

  exportJSON() { return JSON.stringify(this.data, null, 2); }
  importJSON(json) {
    const d = JSON.parse(json);
    if (!Array.isArray(d.tasks) || !Array.isArray(d.notes)) throw new Error('Not a Logbook backup');
    this.data = { ...empty(), ...d, pristine: false };
    this.markAll();
    this.commit();
  }
}

export const store = new Store();
