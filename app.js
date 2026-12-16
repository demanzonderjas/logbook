import { store, todayStr, addDays } from './store.js';
import { sync } from './sync.js';
import { initNotifications, pushActive } from './notify.js';

// ── Helpers ──────────────────────────────────────────────────
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = 'en-GB';
const asDate = (s) => new Date(s + 'T12:00');
const fmt = (s, o) => asDate(s).toLocaleDateString(LOCALE, o);
const fmtTs = (ts) => new Date(ts).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const tsDay = (ts) => todayStr(new Date(ts));

const COLORS = { sage: '#7d9a82', clay: '#c08a6f', sky: '#7f9fb5', sand: '#c4a96b', plum: '#9d859f', slate: '#8a8f98' };
const color = (c) => COLORS[c] || COLORS.sage;

const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  tasks: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M12 13.5V16l1.8 1.2"/>',
  projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  notes: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  journal: '<path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2zM22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  recipe: '<path d="M6 13.5h12V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20z"/><path d="M6 13.5A4 4 0 0 1 7.2 5.7a5 5 0 0 1 9.6 0A4 4 0 0 1 18 13.5"/><path d="M6 17.5h12"/>',
  idea: '<path d="M9 18h6M10 21.5h4M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7h6c0-.7.3-1.3.8-1.7A6.5 6.5 0 0 0 12 2.5z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  moon: '<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  upload: '<path d="M12 15V3m0 0L8 7m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  more: '<circle cx="5" cy="12" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="19" cy="12" r=".8"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  leaf: '<path d="M5 19c0-8 5-13.5 15-15-1 10-7 15-15 15z"/><path d="M5 19 13 11"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

const KINDS = {
  note: { label: 'Note', plural: 'Notes', icon: 'notes' }, idea: { label: 'Idea', plural: 'Ideas', icon: 'idea' },
  book: { label: 'Book', plural: 'Books', icon: 'book' }, recipe: { label: 'Recipe', plural: 'Recipes', icon: 'recipe' },
};
const RECIPE_TEMPLATE = '## Ingredients\n- [ ] \n\n## Method\n1. ';
/** Turn a pasted recipe (from Claude, a site, a message) into { title, body, serves, cookTime, source }. */
function parseRecipe(text) {
  const clean = (s) => s.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/[:：]\s*$/, '').trim();
  const raw = String(text).replace(/\r/g, '');
  const source = (raw.match(/https?:\/\/\S+/) || [])[0] || '';
  // Drop the link itself and leftovers from copying a recipe card (timers like 05:00, buttons, a lone ")").
  const JUNK = /^\s*(\d{1,2}:\d{2}|\)|start cooking|servings?|results from the web|content is user-generated.*|copy|print)\s*$/i;
  let lines = raw.split('\n').map((l) => l.replace(source, '').replace(/\s+$/, ''));
  const all = lines.join('\n').replace(/\*\*/g, '');
  const serves = (all.match(/\b(?:serves|servings|yield|makes|voor|porties)\s*[:：]?\s*(\d+(?:\s*[-–]\s*\d+)?)/i)
    || all.match(/\b(\d+(?:\s*[-–]\s*\d+)?)\s*(?:servings|people|persons|porties|personen)\b/i) || [])[1] || '';
  const cookTime = ((all.match(/\b(?:total time|total|time|cook time|cooking time|ready in|bereidingstijd|tijd)\s*[:：]?\s*(\d[^\n|·,;]*?(?:min(?:utes|uten)?|hours?|hrs?|uur))/i)
    || all.match(/\b(\d+\s*(?:[-–]\s*\d+\s*)?(?:min(?:utes|uten)?|hours?|uur))\b/i) || [])[1] || '').trim();
  // A step timer split over lines: "(5 minutes" … ")" → "(5 minutes)"
  lines = lines.join('\n').replace(/\(([^()\n]*?)\s*\n(?:\s*\n)*\s*\d{1,2}:\d{2}\s*\n\s*\)/g, '($1)').split('\n').filter((l) => !JUNK.test(l));
  while (lines.length && !lines[0].trim()) lines.shift();
  if (serves) { const i = lines.findIndex((l) => l.trim() === serves); if (i > -1 && i < 8) lines.splice(i, 1); } // card's lone servings number
  const title = clean(lines.shift() || '');
  // A short line that only carries servings/time is in the fields now; leave it out of the body.
  const metaOnly = (l) => l.length < 90 && (serves || cookTime) && /\b(serves|servings|yield|porties|total|time|tijd|prep|cook)\b/i.test(l) && !/^\s*([-*•]|\d+[.)])\s/.test(l);
  const HEAD = /^(?:#+\s*)?\**\s*(ingredients?|ingrediënten|benodigdheden|method|instructions?|directions?|steps|stappen|preparation|bereiding|bereidingswijze|werkwijze|notes?|notities|tips?|to serve|serving)\b.*$/i;
  let section = '';
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], t = l.trim();
    if (metaOnly(l)) continue;
    const h = t.match(HEAD);
    if ((h && t.length < 40) || /^#+\s/.test(t)) {
      section = h && /^(ingredi|benodigd)/i.test(h[1]) ? 'ingredients' : h && /^(method|instruction|direction|step|stappen|prep|bereiding|werkwijze)/i.test(h[1]) ? 'steps' : '';
      out.push('', `## ${clean(t)}`); continue;
    }
    if (!t) { out.push(''); continue; }
    const item = l.match(/^\s*(?:[-*•·]|–)\s+(?!\[[ x]\])(.*)/i);
    if (section === 'ingredients') { out.push(`- [ ] ${item ? item[1] : t}`); continue; }
    if (item) { out.push(`- ${item[1]}`); continue; }
    // Card layout puts the step number on its own line: "1" / "Fruit de groenten: …"
    if (section === 'steps' && /^\d{1,2}$/.test(t)) {
      let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length) { out.push(`${t}. ${lines[j].trim()}`); i = j; continue; }
    }
    out.push(l);
  }
  const body = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { title, body, serves, cookTime, source };
}
function addRecipe(text, projectId = null) {
  const r = parseRecipe(text);
  const n = store.add('notes', { kind: 'recipe', title: r.title, body: r.body, serves: r.serves, cookTime: r.cookTime, source: r.source, projectId, tags: [] });
  if (!r.title) ui.focus = '.h1-input';
  location.hash = `#/note/${n.id}`;
}
function openRecipePaste() {
  taskDlg.innerHTML = `<form class="sheet" data-recipe-paste>
    <h3 class="sheet-title" style="margin:0">Paste a recipe</h3>
    <textarea name="text" style="min-height:240px" placeholder="Paste the recipe text (Claude's Copy button works), a link, or both. The first line becomes the name; ingredients turn into a checklist."></textarea>
    <div class="sheet-actions"><button type="button" class="btn" data-action="close-sheet">Cancel</button><button class="btn primary">Add recipe</button></div>
  </form>`;
  taskDlg.showModal();
  $('textarea', taskDlg).focus();
}

/** "Serves 4 · 45 min" */
const recipeMeta = (n) => [n.serves && `Serves ${n.serves}`, n.cookTime].filter(Boolean).join(' · ');
const BOOK_STATUS = { want: 'Want to read', reading: 'Reading', finished: 'Finished', paused: 'Set aside' };

// Tiny, safe markdown (input is escaped first)
function md(src) {
  if (!src || !src.trim()) return '';
  const inline = (t) => t
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  let html = '', list = null;
  const open = (k) => { if (list !== k) { close(); html += k === 'checks' ? '<ul class="checks">' : `<${k}>`; list = k; } };
  const close = () => { if (list) { html += list === 'ol' ? '</ol>' : '</ul>'; list = null; } };
  for (const l of esc(src).split('\n')) {
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { close(); const n = m[1].length + 2; html += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if ((m = l.match(/^\s*[-*]\s+\[( |x)\]\s+(.*)/i))) { open('checks'); html += `<li class="${m[1] === ' ' ? '' : 'checked'}">${inline(m[2])}</li>`; }
    else if ((m = l.match(/^\s*[-*]\s+(.*)/))) { open('ul'); html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { open('ol'); html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^&gt;\s?(.*)/))) { close(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
    else if (!l.trim()) close();
    else { close(); html += `<p>${inline(l)}</p>`; }
  }
  close();
  return html;
}
const plain = (s, n = 160) => String(s || '').replace(/(^|\n)\s*([-*]|\d+[.)])\s+(\[[ x]\]\s*)?/gi, '$1').replace(/[#*>`_\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

function dueInfo(due) {
  const t = todayStr();
  if (due < t) return { label: due === addDays(t, -1) ? 'Yesterday' : fmt(due, { day: 'numeric', month: 'short' }), cls: 'overdue' };
  if (due === t) return { label: 'Today', cls: 'today' };
  if (due === addDays(t, 1)) return { label: 'Tomorrow', cls: '' };
  if (due <= addDays(t, 6)) return { label: fmt(due, { weekday: 'long' }), cls: '' };
  return { label: fmt(due, { day: 'numeric', month: 'short' }), cls: '' };
}

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const repeatLabel = (n) => n === 1 ? 'daily' : n === 7 ? 'weekly' : n % 7 === 0 ? `every ${n / 7} weeks` : `every ${n} days`;

/** "water the plants every 3 days" → { title: 'water the plants', repeat: 3 } */
function parseRepeat(text) {
  const m = text.match(/\s+(?:every\s+(\d+)\s+days?|every\s+day|daily|every\s+(\d+)\s+weeks?|every\s+week|weekly)\s*$/i);
  if (!m) return { title: text, repeat: null };
  const repeat = m[1] ? +m[1] : m[2] ? +m[2] * 7 : /week/i.test(m[0]) ? 7 : 1;
  return { title: text.slice(0, m.index).trim() || text, repeat: repeat > 0 ? repeat : null };
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** "Dentist tomorrow at 14:30 every 7 days" → title, due, time, repeat */
function parseTask(text) {
  let { title, repeat } = parseRepeat(text);
  let due = null, time = null;
  const tm = title.match(/(^|\s)(?:at\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s|$)/i);
  if (tm) { time = `${tm[2].padStart(2, '0')}:${tm[3]}`; title = title.replace(tm[0], ' '); }
  const dm = title.match(/(^|\s)(?:on\s+)?(today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?=\s|$)/i);
  if (dm) {
    const w = dm[2].toLowerCase(), t = todayStr();
    due = w === 'today' ? t : w === 'tomorrow' ? addDays(t, 1)
      : addDays(t, (WEEKDAYS.indexOf(w) - new Date().getDay() + 7) % 7);
    title = title.replace(dm[0], ' ');
  }
  title = title.replace(/\s+/g, ' ').trim() || text;
  return { title, repeat, due, time };
}

// ── Progress tasks: a number you follow over time (accounts, indexed pages, kilometres…) ──
const isProgress = (t) => !!t?.progress;
/** "1,200" / "1.200" (thousands) → 1200; "3,5" / "3.5" → 3.5. Null when it isn't a number. */
function parseNum(s) {
  let x = String(s ?? '').trim().replace(/\s/g, '');
  if (!x) return null;
  x = /^[+-]?\d{1,3}([.,]\d{3})+$/.test(x) ? x.replace(/[.,]/g, '') : x.replace(/,/g, '.');
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}
const fmtNum = (n) => n == null ? '–' : n.toLocaleString(LOCALE, { maximumFractionDigits: 2 });
const fmtDelta = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + fmtNum(Math.abs(n));
/** Latest reading, the one before, and how far along the target. */
function progressInfo(t) {
  const log = t.progress?.log || [];
  const last = log[log.length - 1], prev = log[log.length - 2];
  const target = t.progress?.target ?? null;
  const first = log[0]?.v ?? 0;
  // Counting up: how far from zero to the target. Counting down (open bugs 120 → 0): how far from the first reading.
  const from = target < first ? first : 0;
  const pct = target != null && last ? Math.max(0, Math.min(100, target === from ? 100 : ((last.v - from) / (target - from)) * 100)) : null;
  return { log, last, prev, target, unit: t.progress?.unit || '', delta: last && prev ? last.v - prev.v : null, pct };
}
/** "Indexed pages 1200/5000" → title, first reading 1200, target 5000. "Accounts 340" → first reading only. */
function parseProgress(text) {
  const n = '([+-]?\\d[\\d.,]*)';
  let m = text.match(new RegExp(`\\s+${n}\\s*(?:/|of|→|->|to)\\s*${n}\\s*$`, 'i'));
  if (m) return { title: text.slice(0, m.index).trim() || text, value: parseNum(m[1]), target: parseNum(m[2]) };
  m = text.match(new RegExp(`\\s+${n}\\s*$`));
  if (m) return { title: text.slice(0, m.index).trim() || text, value: parseNum(m[1]), target: null };
  return { title: text, value: null, target: null };
}
function addProgress(text, project = '') {
  const p = parseProgress(text);
  const t = store.add('tasks', { title: p.title, done: false, projectId: project || null, due: null, time: null, remind: null, notes: '', repeat: null,
    progress: { unit: '', target: p.target, log: p.value != null ? [{ d: todayStr(), v: p.value }] : [] } });
  openTask(t.id);
  $(p.value == null ? '.pp-input' : '[data-bind$=":progress.unit"]', taskDlg)?.focus();
}
function sparkline(log, w = 320, h = 56) {
  if (log.length < 2) return '';
  const xs = log.map((e) => asDate(e.d).getTime()), vs = log.map((e) => e.v);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)], [y0, y1] = [Math.min(...vs), Math.max(...vs)];
  const pad = 4;
  const pt = (e, i) => [pad + (x1 === x0 ? i / (log.length - 1) : (xs[i] - x0) / (x1 - x0)) * (w - pad * 2),
    pad + (y1 === y0 ? 0.5 : 1 - (e.v - y0) / (y1 - y0)) * (h - pad * 2)];
  const pts = log.map(pt);
  const line = pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="${pad},${h} ${line} ${(w - pad).toFixed(1)},${h}" class="spark-fill"/>
    <polyline points="${line}" class="spark-line" vector-effect="non-scaling-stroke"/>
    <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3" class="spark-dot"/></svg>`;
}
/** The compact part of a progress task's row: "1,240 / 5,000 accounts", a little bar, the last change. */
function progressMeta(t) {
  const { last, target, unit, delta, pct } = progressInfo(t);
  const val = last ? `${fmtNum(last.v)}${target != null ? ` / ${fmtNum(target)}` : ''}${unit ? ` ${esc(unit)}` : ''}` : 'No value yet';
  return `<span class="chip pchip" title="${last ? `Last logged ${fmt(last.d, { day: 'numeric', month: 'short' })}` : ''}">${pct != null ? `<span class="pbar"><span style="width:${pct}%"></span></span>` : ''}${val}</span>`
    + (delta ? `<span class="chip delta ${delta > 0 ? 'up' : 'down'}">${fmtDelta(delta)}</span>` : '');
}

const REMINDERS = [['', 'No reminder'], ['0', 'At the time'], ['5', '5 min before'], ['15', '15 min before'],
  ['30', '30 min before'], ['60', '1 hour before'], ['1440', '1 day before']];
const DEFAULT_REMIND = 15;

const words = (s) => { const n = (String(s).match(/\S+/g) || []).length; return n ? `${n} word${n === 1 ? '' : 's'}` : ''; };
const PROMPTS = ['Start anywhere.', 'What’s on your mind?', 'What are you noticing today?', 'What is taking up space in your head?',
  'What felt good today?', 'What are you curious about right now?', 'Write it out. Only you will read this.'];
const promptFor = (date) => PROMPTS[Math.floor(asDate(date).getTime() / 864e5) % PROMPTS.length];

const ui = { capture: 'task', taskFilter: 'all', showDone: false, showLater: false, focus: null, backHash: '#/journal', pending: false, signin: { mode: 'signin', email: '', error: '', notice: '' } };

// ── Pieces ───────────────────────────────────────────────────
const projChip = (p) => p ? `<a class="chip proj" href="#/project/${p.id}" style="--c:${color(p.color)}">${esc(p.name)}</a>` : '';

function taskRow(t, { showProject = true } = {}) {
  const p = showProject && t.projectId && store.get('projects', t.projectId);
  const d = t.due && !t.done ? dueInfo(t.due) : null;
  if (isProgress(t)) return `<li class="task is-progress ${t.done ? 'done' : ''}">
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="Finish tracking" title="${t.done ? 'Track again' : 'Finish tracking'}">${icon('check')}</button>
    <input class="task-title" value="${esc(t.title)}" data-bind="tasks:${t.id}:title" aria-label="What you track">
    <span class="task-meta">${projChip(p)}${progressMeta(t)}${d ? `<span class="chip ${d.cls}" title="Next check-in">${d.label}</span>` : ''}</span>
    ${t.done ? '' : `<button class="icon-btn log" data-action="log-progress" data-id="${t.id}" aria-label="Log a value" title="Log a value">${icon('plus')}</button>`}
    <button class="icon-btn more" data-action="task-menu" data-id="${t.id}" aria-label="Details">${icon('more')}</button>
  </li>`;
  return `<li class="task ${t.done ? 'done' : ''}">
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="Complete">${icon('check')}</button>
    <input class="task-title" value="${esc(t.title)}" data-bind="tasks:${t.id}:title" aria-label="Task">
    <span class="task-meta">${projChip(p)}${d ? `<span class="chip ${d.cls}">${d.label}${t.time ? ` · ${t.time}` : ''}${t.time && t.remind != null ? icon('bell') : ''}</span>` : ''}${t.repeat && !t.done ? `<span class="chip" title="Repeats ${repeatLabel(t.repeat)}">${icon('repeat')}${t.repeat === 1 ? 'daily' : t.repeat === 7 ? 'weekly' : t.repeat + 'd'}</span>` : ''}${t.notes ? `<span class="chip" title="Has notes">${icon('pen')}</span>` : ''}</span>
    <button class="icon-btn more" data-action="task-menu" data-id="${t.id}" aria-label="Details">${icon('more')}</button>
  </li>`;
}
const taskList = (ts, o) => ts.length ? `<ul class="tasks">${ts.map((t) => taskRow(t, o)).join('')}</ul>` : '';

function capture({ project = '', due = '', kinds = ['task', 'note'], placeholder } = {}) {
  const k = kinds.includes(ui.capture) ? ui.capture : kinds[0];
  const ph = placeholder || (k === 'task' ? 'Add a task…' : k === 'book' ? 'Book title…' : k === 'recipe' ? 'Recipe name…' : k === 'progress' ? 'What are you tracking? e.g. Indexed pages 1200/5000' : 'New note title…');
  return `<form class="capture" data-capture data-project="${project}" data-due="${due}" data-kind="${k}">
    ${icon('plus')}
    <input name="text" placeholder="${ph}" autocomplete="off" enterkeyhint="done">
    ${kinds.length > 1 ? `<div class="seg">${kinds.map((x) => `<button type="button" class="${x === k ? 'on' : ''}" data-action="capture-kind" data-id="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</div>` : ''}
  </form>`;
}

function noteCard(n) {
  const k = KINDS[n.kind] || KINDS.note;
  const p = n.projectId && store.get('projects', n.projectId);
  const book = n.kind === 'book'
    ? `<div class="subtle" style="font-size:14px">${esc(n.author || 'Unknown author')}${n.rating ? ` · <span class="stars">${'★'.repeat(n.rating)}</span>` : ''}</div>`
    : n.kind === 'recipe' && recipeMeta(n) ? `<div class="subtle" style="font-size:14px">${esc(recipeMeta(n))}</div>` : '';
  return `<a class="card" href="#/note/${n.id}">
    <div class="kind">${icon(k.icon)} ${n.kind === 'book' ? BOOK_STATUS[n.bookStatus] || 'Book' : k.label}${p ? ` · ${esc(p.name)}` : ''}</div>
    <h3>${esc(n.title) || '<span class="subtle">Untitled</span>'}</h3>${book}
    <p>${esc(plain(n.body))}</p>
    <small>${fmtTs(n.updated)}</small>
  </a>`;
}

const sortOpen = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99') || a.created - b.created;
/** Check-ins that are due first, then the rest by name. */
const sortProgress = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title);
const openTasks = () => store.all('tasks').filter((t) => !t.done);
/** Appointments (anything with a time), routines that skip days and anything planned
 *  for a later day live under Scheduled. Tasks keeps what's undated or due by today. */
const isScheduled = (t) => !isProgress(t) && ((t.repeat ? t.repeat > 1 : !!t.time) || (!t.done && !!t.due && t.due > todayStr()));
/** Open, untimed, non-repeating tasks planned for a later day. */
const isPlanned = (t) => !t.repeat && !t.time;
/** Open tasks bucketed by when they're due. */
const byWhen = (open, t) => [
  ['Overdue', open.filter((x) => x.due && x.due < t), 'warn'],
  ['Today', open.filter((x) => x.due === t)],
  ['Next 7 days', open.filter((x) => x.due > t && x.due <= addDays(t, 7))],
  ['Later', open.filter((x) => x.due > addDays(t, 7))],
  ['Anytime', open.filter((x) => !x.due)],
];
const groupList = (groups, o) => groups.filter((g) => g[1].length).map(([l, ts, c]) => `<div class="group-label ${c || ''}">${l}</div>${taskList(ts, o)}`).join('');

// ── Views ────────────────────────────────────────────────────
/** The day's journal entry as a compact card; the writing space is one tap away. */
function dayLogCard(date, isToday) {
  const body = store.day(date).body;
  const text = plain(body, 400);
  return `<a class="card daylog-card" href="#/write/${date}">
    ${text ? `<p>${esc(text)}</p>` : `<p class="daylog-prompt">${esc(isToday ? promptFor(date) : 'Nothing written for this day.')}</p>`}
    <small>${text ? words(body) : ''}<span class="spacer"></span><span class="with-icon">${icon('pen')} ${text ? 'Continue writing' : 'Start writing'}</span></small>
  </a>`;
}

function dayView(date) {
  const t = todayStr();
  const isToday = date === t;
  const tasks = store.all('tasks');
  const focus = tasks.filter((x) => !x.done && x.due && (isToday ? x.due <= date : x.due === date)).sort(sortOpen);
  const done = tasks.filter((x) => x.done && x.doneAt && tsDay(x.doneAt) === date);
  const touched = store.all('notes').filter((n) => tsDay(n.updated) === date || tsDay(n.created) === date);
  const prev = addDays(date, -1), next = addDays(date, 1);
  const nav = (d) => (d === t ? '#/today' : `#/day/${d}`);

  return `<header class="page-head">
      <div class="row"><p class="eyebrow">${isToday ? greeting() : date < t ? 'Looking back' : 'Looking ahead'}</p>
        <div class="day-nav">
          <a class="icon-btn" href="${nav(prev)}" title="Previous day">${icon('left')}</a>
          ${isToday ? '' : '<a class="btn" href="#/today">Today</a>'}
          <a class="icon-btn" href="${nav(next)}" title="Next day">${icon('right')}</a>
        </div></div>
      <h1>${fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
    </header>
    ${capture({ due: date, placeholder: isToday ? 'What needs doing today?' : undefined })}
    <section>
      <h2>${isToday ? 'Focus' : 'Planned'}</h2>
      ${focus.length ? taskList(focus) : `<p class="empty">${isToday ? 'Nothing due. A spacious day.' : 'Nothing planned.'}</p>`}
      ${done.length ? `<div class="group-label"><button class="link-btn" data-action="show-done">${ui.showDone ? 'Hide' : 'Show'} ${done.length} completed</button></div>${ui.showDone ? taskList(done) : ''}` : ''}
    </section>
    <section class="daylog">
      <h2>Day log</h2>
      ${dayLogCard(date, isToday)}
    </section>
    ${touched.length ? `<section><h2>Notes from this day</h2><div class="grid">${touched.slice(0, 6).map(noteCard).join('')}</div></section>` : ''}`;
}

function tasksView() {
  const t = todayStr();
  const projects = store.all('projects').filter((p) => p.status !== 'done');
  const f = ui.taskFilter;
  const match = (x) => f === 'all' || (f === 'none' ? !x.projectId : x.projectId === f);
  const open = openTasks().filter((x) => match(x) && !isScheduled(x) && !isProgress(x)).sort(sortOpen);
  const prog = openTasks().filter((x) => match(x) && isProgress(x)).sort(sortProgress);
  const scheduled = openTasks().filter((x) => match(x) && isScheduled(x)).length;
  const done = store.all('tasks').filter((x) => x.done && match(x) && !isScheduled(x)).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  return `<header class="page-head"><p class="eyebrow">${open.length} open${prog.length ? ` · ${prog.length} tracked` : ''}</p><h1>Tasks</h1></header>
    ${capture({ kinds: ['task', 'progress'], project: f !== 'all' && f !== 'none' ? f : '' })}
    <div class="tabs">
      <button class="${f === 'all' ? 'on' : ''}" data-action="filter" data-id="all">Everything</button>
      ${projects.map((p) => `<button class="${f === p.id ? 'on' : ''}" data-action="filter" data-id="${p.id}" style="--c:${color(p.color)}"><span class="dot"></span>${esc(p.name)}</button>`).join('')}
      <button class="${f === 'none' ? 'on' : ''}" data-action="filter" data-id="none">Loose ends</button>
    </div>
    <section>
      ${open.length ? groupList(byWhen(open, t), { showProject: f === 'all' }) : '<p class="empty">All clear.</p>'}
      ${scheduled ? `<p class="subtle" style="font-size:14px;margin-top:14px"><a class="link-btn with-icon" href="#/scheduled">${icon('calendar')} ${scheduled} upcoming, timed or repeating in Scheduled</a></p>` : ''}
    </section>
    ${prog.length ? `<section><h2>Progress</h2>${taskList(prog, { showProject: f === 'all' })}</section>` : ''}
    ${done.length ? `<section><h2>Completed <span class="spacer"></span><button class="link-btn" data-action="show-done">${ui.showDone ? 'Hide' : `Show ${done.length}`}</button></h2>
      ${ui.showDone ? taskList(done.slice(0, 50), { showProject: f === 'all' }) : ''}</section>` : ''}`;
}

function scheduledView() {
  const t = todayStr();
  const open = openTasks().filter(isScheduled).sort(sortOpen);
  const planned = open.filter(isPlanned);
  const appts = open.filter((x) => !x.repeat && x.time);
  const routines = open.filter((x) => x.repeat).sort((a, b) => a.repeat - b.repeat || sortOpen(a, b));
  return `<header class="page-head"><p class="eyebrow">${appts.length} appointment${appts.length === 1 ? '' : 's'} · ${planned.length ? `${planned.length} planned · ` : ''}${routines.length} repeating</p><h1>Scheduled</h1></header>
    ${capture({ kinds: ['task'], placeholder: 'Dentist tomorrow at 14:30…' })}
    ${planned.length ? `<section>
      <h2>Planned</h2>
      ${groupList(byWhen(planned, t))}
    </section>` : ''}
    <section>
      <h2>Appointments</h2>
      ${appts.length ? groupList(byWhen(appts, t)) : '<p class="empty">Nothing booked. Add a time to plan one.</p>'}
    </section>
    <section>
      <h2>Repeating</h2>
      ${routines.length ? taskList(routines) : '<p class="empty">No routines yet. Try “water the plants every 3 days”.</p>'}
    </section>`;
}

function projectCard(p) {
  const ts = store.all('tasks').filter((t) => t.projectId === p.id);
  const done = ts.filter((t) => t.done).length;
  const notes = store.all('notes').filter((n) => n.projectId === p.id).length;
  const pct = ts.length ? Math.round((done / ts.length) * 100) : 0;
  return `<a class="card project-card" href="#/project/${p.id}" style="--c:${color(p.color)}">
    <h3><span class="dot"></span>${esc(p.name)}</h3>
    ${p.description ? `<p>${esc(p.description)}</p>` : ''}
    <div class="progress"><span style="width:${pct}%"></span></div>
    <small>${ts.length - done} open · ${notes} note${notes === 1 ? '' : 's'}</small>
  </a>`;
}

function projectsView() {
  const ps = store.all('projects');
  const active = ps.filter((p) => p.status === 'active');
  const rest = ps.filter((p) => p.status !== 'active');
  return `<header class="page-head"><p class="eyebrow">Work, play, everything in between</p><h1>Projects</h1></header>
    <section><div class="grid">${active.map(projectCard).join('')}
      <button class="card new" data-action="new-project">${icon('plus')} New project</button></div></section>
    ${rest.length ? `<section><h2>Paused & finished</h2><div class="grid">${rest.map(projectCard).join('')}</div></section>` : ''}`;
}

function projectView(id) {
  const p = store.get('projects', id);
  if (!p) return notFound();
  const ts = store.all('tasks').filter((t) => t.projectId === id);
  const open = ts.filter((t) => !t.done && !isScheduled(t) && !isProgress(t)).sort(sortOpen);
  const prog = ts.filter((t) => !t.done && isProgress(t)).sort(sortProgress);
  const done = ts.filter((t) => t.done && !isScheduled(t)).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const sched = ts.filter((t) => !t.done && isScheduled(t)).sort(sortOpen);
  // Only what's due today (or overdue) by default; the rest waits behind a toggle.
  const later = sched.filter((t) => t.due && t.due > todayStr());
  const shown = ui.showLater ? sched : sched.filter((t) => !later.includes(t));
  const planned = shown.filter(isPlanned), appts = shown.filter((t) => !t.repeat && t.time), routines = shown.filter((t) => t.repeat);
  const notes = store.all('notes').filter((n) => n.projectId === id).sort((a, b) => b.updated - a.updated);
  return `<a class="back" href="#/projects">${icon('left')} Projects</a>
    <header class="page-head" style="margin-bottom:0">
      <div class="row"><span class="dot" style="--c:${color(p.color)}"></span><input class="h1-input" value="${esc(p.name)}" data-bind="projects:${id}:name" placeholder="Project name"></div>
      <textarea class="lede-input" rows="1" data-bind="projects:${id}:description" placeholder="What is this about?">${esc(p.description)}</textarea>
    </header>
    <div class="props">
      <label class="prop">Status <select data-bind="projects:${id}:status">
        ${['active', 'paused', 'done'].map((s) => `<option value="${s}" ${p.status === s ? 'selected' : ''}>${{ active: 'Active', paused: 'Paused', done: 'Finished' }[s]}</option>`).join('')}
      </select></label>
      <span class="prop">Colour <span class="swatches">${Object.keys(COLORS).map((c) => `<button class="swatch ${p.color === c ? 'on' : ''}" style="--c:${COLORS[c]}" data-action="color" data-id="${id}:${c}" aria-label="${c}"></button>`).join('')}</span></span>
    </div>
    ${capture({ project: id, kinds: ['task', 'progress', 'note'] })}
    <section><h2>Tasks</h2>
      ${open.length ? taskList(open, { showProject: false }) : '<p class="empty">No open tasks.</p>'}
      ${done.length ? `<div class="group-label"><button class="link-btn" data-action="show-done">${ui.showDone ? 'Hide' : 'Show'} ${done.length} completed</button></div>${ui.showDone ? taskList(done, { showProject: false }) : ''}` : ''}
    </section>
    ${prog.length ? `<section><h2>Progress</h2>${taskList(prog, { showProject: false })}</section>` : ''}
    ${sched.length ? `<section><h2>Scheduled</h2>
      ${shown.length ? groupList([['Planned', planned], ['Appointments', appts], ['Repeating', routines]], { showProject: false }) : '<p class="empty">Nothing scheduled for today.</p>'}
      ${later.length ? `<div class="group-label"><button class="link-btn" data-action="show-later">${ui.showLater ? 'Hide' : 'Show'} ${later.length} upcoming</button></div>` : ''}
    </section>` : ''}
    <section><h2>Notes <span class="spacer"></span><button class="link-btn" data-action="new-note" data-id="note:${id}">+ New note</button></h2>
      ${notes.length ? `<div class="grid">${notes.map(noteCard).join('')}</div>` : '<p class="empty">No notes yet.</p>'}
    </section>
    <div class="meta-foot">Started ${fmtTs(p.created)}<button class="btn danger" data-action="del-project" data-id="${id}">Delete project</button></div>`;
}

function notesView(kind) {
  const all = store.all('notes').slice().sort((a, b) => b.updated - a.updated);
  const list = kind ? all.filter((n) => n.kind === kind) : all;
  const tab = (k, l) => `<a href="#/notes${k ? '/' + k : ''}" class="${(kind || '') === k ? 'on' : ''}">${l}</a>`;
  let body;
  if (kind === 'book') {
    const by = (s) => list.filter((n) => (n.bookStatus || 'want') === s);
    body = ['reading', 'want', 'finished', 'paused'].map((s) => by(s).length
      ? `<section><h2>${BOOK_STATUS[s]}</h2><div class="grid">${by(s).map(noteCard).join('')}</div></section>` : '').join('')
      || '<p class="empty">No books yet. Add the one on your nightstand.</p>';
  } else {
    body = list.length ? `<div class="grid">${list.map(noteCard).join('')}</div>`
      : `<p class="empty">${kind === 'recipe' ? 'No recipes yet. Add the one you cook most.' : 'Nothing here yet.'}</p>`;
  }
  const kinds = kind ? [kind] : ['note', 'idea', 'book', 'recipe'];
  return `<header class="page-head"><p class="eyebrow">${all.length} notes</p><h1>Notes</h1></header>
    ${capture({ kinds })}
    <div class="tabs">${tab('', 'All')}${Object.entries(KINDS).map(([k, v]) => tab(k, v.plural)).join('')}
      ${!kind || kind === 'recipe' ? `<button class="link-btn with-icon" data-action="paste-recipe" style="margin-left:auto">${icon('recipe')} Paste a recipe</button>` : ''}</div>
    ${body}`;
}

function noteView(id) {
  const n = store.get('notes', id);
  if (!n) return notFound();
  const projects = store.all('projects');
  const isBook = n.kind === 'book', isRecipe = n.kind === 'recipe';
  return `<a class="back" href="#/notes${n.kind !== 'note' ? '/' + n.kind : ''}">${icon('left')} ${(KINDS[n.kind] || KINDS.note).plural}</a>
    <header class="page-head" style="margin-bottom:0">
      <input class="h1-input" value="${esc(n.title)}" data-bind="notes:${id}:title" placeholder="${isBook ? 'Book title' : isRecipe ? 'Recipe name' : 'Untitled'}">
      ${isBook ? `<input class="lede-input" value="${esc(n.author)}" data-bind="notes:${id}:author" placeholder="by…">` : ''}
      ${isRecipe ? `<input class="lede-input" value="${esc(n.source || '')}" data-bind="notes:${id}:source" placeholder="From… (a person, book or link)">` : ''}
      ${isRecipe && /^https?:\/\//.test(n.source || '') ? `<a class="btn source-link" href="${esc(n.source)}" target="_blank" rel="noopener">${icon('expand')} ${/claude\.ai/.test(n.source) ? 'Open in Claude' : 'Open original'}</a>` : ''}
    </header>
    <div class="props">
      <label class="prop">Type <select data-bind="notes:${id}:kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${n.kind === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
      ${isBook ? `<label class="prop">Status <select data-bind="notes:${id}:bookStatus">${Object.entries(BOOK_STATUS).map(([k, v]) => `<option value="${k}" ${(n.bookStatus || 'want') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <span class="prop">Rating <span class="rate">${[1, 2, 3, 4, 5].map((r) => `<button class="${r <= (n.rating || 0) ? 'on' : ''}" data-action="rate" data-id="${id}:${r}">★</button>`).join('')}</span></span>` : ''}
      ${isRecipe ? `<label class="prop">Serves <input type="text" inputmode="numeric" class="short" value="${esc(n.serves || '')}" data-bind="notes:${id}:serves" placeholder="4"></label>
        <label class="prop">Time <input type="text" class="short" value="${esc(n.cookTime || '')}" data-bind="notes:${id}:cookTime" placeholder="45 min"></label>` : ''}
      <label class="prop">Project <select data-bind="notes:${id}:projectId"><option value="">—</option>${projects.map((p) => `<option value="${p.id}" ${n.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label class="prop">Tags <input type="text" value="${esc((n.tags || []).join(', '))}" data-bind="notes:${id}:tags" placeholder="comma, separated"></label>
    </div>
    <div class="prose" data-edit="notes:${id}:body" data-placeholder="${isBook ? 'Thoughts, quotes, what stayed with you…' : isRecipe ? 'Ingredients and method…' : 'Start writing…'}">${md(n.body)}</div>
    <div class="meta-foot">Created ${fmtTs(n.created)} · edited ${fmtTs(n.updated)}<button class="btn danger" data-action="del-note" data-id="${id}">Delete</button></div>`;
}

function journalView() {
  const t = todayStr();
  const days = Object.entries(store.data.days).filter(([, d]) => d.body?.trim()).sort((a, b) => b[0].localeCompare(a[0]));
  // last 12 weeks dots
  const start = addDays(t, -83);
  const dots = Array.from({ length: 84 }, (_, i) => addDays(start, i));
  const has = new Set(days.map((d) => d[0]));
  let month = '';
  const items = days.map(([date, d]) => {
    const m = fmt(date, { month: 'long', year: 'numeric' });
    const head = m !== month ? `<div class="group-label">${(month = m)}</div>` : '';
    return `${head}<a class="list-item" href="#/write/${date}"><span class="date">${fmt(date, { weekday: 'short', day: 'numeric' })}</span><span class="excerpt">${esc(plain(d.body, 200))}</span></a>`;
  }).join('');
  return `<header class="page-head"><div class="row"><div><p class="eyebrow">${days.length} ${days.length === 1 ? 'day' : 'days'} written</p><h1>Journal</h1></div>
      <a class="btn primary" href="#/write/${t}" style="margin-left:auto">${icon('pen')} ${has.has(t) ? 'Continue today' : 'Write today'}</a></div></header>
    <section class="paper" style="padding:18px 20px">
      <div style="display:grid;grid-template-columns:repeat(12,1fr);grid-auto-flow:column;grid-template-rows:repeat(7,1fr);gap:4px">
        ${dots.map((d) => `<a href="#/write/${d}" title="${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}" style="aspect-ratio:1;border-radius:4px;max-height:18px;background:${has.has(d) ? 'var(--accent)' : 'var(--surface-2)'};${d === t ? 'outline:1.5px solid var(--accent);outline-offset:1px' : ''}"></a>`).join('')}
      </div>
    </section>
    <section class="list">${items || '<p class="empty">No entries yet.</p>'}</section>`;
}

/** A quiet, full-screen page with nothing but your words. */
function writeView(date) {
  const t = todayStr();
  const body = store.day(date).body || '';
  const label = fmt(date, { weekday: 'long', day: 'numeric', month: 'long', ...(date.slice(0, 4) !== t.slice(0, 4) ? { year: 'numeric' } : {}) });
  return `<div class="write-space">
    <header class="write-bar">
      <a class="write-done" href="${ui.backHash}">${icon('left')} Done</a>
      <span class="write-date">${date === t ? 'Today' : label}</span>
      <span class="write-count" id="wc">${words(body)}</span>
    </header>
    <textarea class="write-area" data-day="${date}" placeholder="${promptFor(date)}" spellcheck="true" aria-label="Journal entry for ${label}">${esc(body)}</textarea>
  </div>`;
}

const notFound = () => `<p class="empty">This page has wandered off. <a href="#/today" style="color:var(--accent)">Back to today</a></p>`;

// ── Render ───────────────────────────────────────────────────
const main = $('#main');
function route() {
  const [view = 'today', arg] = location.hash.replace(/^#\/?/, '').split('/');
  return { view: view || 'today', arg };
}

function render() {
  const { view, arg } = route();
  const views = {
    today: () => dayView(todayStr()), day: () => dayView(arg || todayStr()), tasks: tasksView, scheduled: scheduledView,
    projects: projectsView, project: () => projectView(arg), notes: () => notesView(arg), note: () => noteView(arg), journal: journalView,
    write: () => writeView(/^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : todayStr()),
  };
  const writing = view === 'write';
  if (!writing) ui.backHash = location.hash || '#/today';
  document.body.classList.toggle('focus-mode', writing);
  document.body.classList.remove('typing');
  main.innerHTML = (views[view] || views.today)();
  const navKey = { day: 'today', project: 'projects', note: 'notes', write: 'journal' }[view] || view;
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
  renderSidebar();
  $$('textarea', main).forEach(autosize);
  if (writing) {
    const ta = $('.write-area');
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
    keepRoomBelow(ta);
  }
  if (ui.focus) { $(ui.focus)?.focus(); ui.focus = null; }
}

/** Changes from another device: don't pull the rug out while you're typing. */
const editing = () => {
  const a = document.activeElement;
  return !!a && a.matches('input:not([type=checkbox]), textarea, select') && !a.closest('#searchDialog');
};
function onStoreChange(src) {
  if (src === 'remote' && editing()) ui.pending = true;
  else render();
}
document.addEventListener('focusout', () => setTimeout(() => {
  if (ui.pending && !editing()) { ui.pending = false; render(); }
}, 0));

function renderSidebar() {
  const open = openTasks();
  $('#openCount').textContent = open.filter((t) => !isScheduled(t) && !isProgress(t)).length || '';
  $('#sideProjects').innerHTML = store.all('projects').filter((p) => p.status === 'active').map((p) =>
    `<a class="side-project" href="#/project/${p.id}" style="--c:${color(p.color)}"><span class="dot"></span>${esc(p.name)}</a>`).join('')
    || '<p class="subtle" style="font-size:13px;padding:0 10px;margin:0">No projects yet</p>';
}

function autosize(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }

/** Where the caret sits inside a textarea, in px from its top (measured with a hidden mirror). */
function caretTop(ta) {
  const cs = getComputedStyle(ta);
  const m = document.createElement('div');
  for (const p of ['boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderLeftWidth',
    'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'textIndent', 'tabSize']) m.style[p] = cs[p];
  Object.assign(m.style, { position: 'absolute', visibility: 'hidden', top: '0', left: '-9999px', whiteSpace: 'pre-wrap', overflowWrap: 'break-word' });
  m.textContent = ta.value.slice(0, ta.selectionEnd);
  const mark = document.createElement('span');
  mark.textContent = '​';
  m.appendChild(mark);
  document.body.appendChild(m);
  const y = mark.offsetTop + mark.offsetHeight;
  m.remove();
  return y;
}

/** Writing space: keep the line you're on in the upper half, so there's always room below to write into. */
function keepRoomBelow(ta) {
  const vh = window.visualViewport?.height || window.innerHeight;
  const caretY = ta.getBoundingClientRect().top + caretTop(ta);
  const over = caretY - vh * 0.5;
  if (over > 0) window.scrollBy({ top: over });
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

// ── Actions ──────────────────────────────────────────────────
const taskDlg = $('#taskDialog');
function openTask(id) {
  const t = store.get('tasks', id);
  if (!t) return;
  const prog = isProgress(t);
  const status = prog ? (t.done
    ? `${icon('check')} Finished tracking${t.doneAt ? ` ${fmt(tsDay(t.doneAt), { day: 'numeric', month: 'short' })}` : ''} <span class="spacer"></span><span class="link-btn">Track again</span>`
    : `<span class="ring"></span> Tracking <span class="spacer"></span><span class="link-btn">Finish</span>`)
    : t.done
    ? `${icon('check')} Completed${t.doneAt ? ` ${fmt(tsDay(t.doneAt), { day: 'numeric', month: 'short' })}` : ''} <span class="spacer"></span><span class="link-btn">Reopen</span>`
    : `<span class="ring"></span> Open <span class="spacer"></span><span class="link-btn">Mark done</span>`;
  taskDlg.innerHTML = `<form method="dialog" class="sheet" data-task="${id}">
    <button type="button" class="sheet-status ${t.done ? 'is-done' : ''}" data-action="toggle" data-id="${id}">${status}</button>
    <input class="sheet-title" value="${esc(t.title)}" data-bind="tasks:${id}:title" ${prog ? '' : 'autofocus'}>
    ${prog ? progressPanel(t) : ''}
    <div class="row">
      <label>Project<select data-bind="tasks:${id}:projectId"><option value="">— None</option>${store.all('projects').map((p) => `<option value="${p.id}" ${t.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label>Due<input type="date" value="${t.due || ''}" data-bind="tasks:${id}:due"></label>
    </div>
    <div class="row">
      <label>Time<input type="time" value="${t.time || ''}" data-bind="tasks:${id}:time"></label>
      <label>Reminder<select data-bind="tasks:${id}:remind">${REMINDERS.map(([v, l]) => `<option value="${v}" ${String(t.remind ?? '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <label>${prog ? 'Check in' : 'Repeat'}
      <span class="repeat-input">every <input type="number" min="1" max="365" inputmode="numeric" value="${t.repeat || ''}" placeholder="–" data-bind="tasks:${id}:repeat"> days</span>
      <span class="hint">${prog ? 'Optional. Each time you log a value, it comes back on Today that many days later.' : 'Leave empty for a one-off. When you tick it off, the next one appears that many days later.'}</span>
    </label>
    <textarea data-bind="tasks:${id}:notes" placeholder="Notes, links, details…">${esc(t.notes)}</textarea>
    <div class="sheet-actions"><button type="button" class="btn danger" data-action="del-task" data-id="${id}">Delete</button><button class="btn primary">Done</button></div>
  </form>`;
  if (!taskDlg.open) taskDlg.showModal();
}
/** The heart of a progress task's sheet: where it stands, the trend, a place to log the next value, and the history. */
function progressPanel(t) {
  const { log, last, target, unit, pct } = progressInfo(t);
  const u = unit ? ` ${esc(unit)}` : '';
  const recent = log.slice(-10).reverse();
  return `<div class="pp">
    <div class="pp-head">
      <span class="pp-value">${last ? fmtNum(last.v) : '–'}</span>
      <span class="pp-of">${target != null ? `of ${fmtNum(target)}` : ''}${u}</span>
      ${pct != null ? `<span class="pp-pct">${Math.round(pct)}%</span>` : ''}
    </div>
    ${pct != null ? `<div class="pbar big"><span style="width:${pct}%"></span></div>` : ''}
    ${sparkline(log)}
    ${t.done ? '' : `<div class="pp-log">
      <input class="pp-input" type="text" inputmode="decimal" autocomplete="off" placeholder="${last ? 'New value, or +50' : 'Current value'}" aria-label="New value">
      <input class="pp-date" type="date" value="${todayStr()}" max="${todayStr()}" aria-label="Date">
      <button type="button" class="btn primary" data-action="add-reading" data-id="${t.id}">Log</button>
    </div>`}
    ${recent.length ? `<ul class="pp-history">${recent.map((e) => {
      const i = log.indexOf(e), before = log[i - 1];
      return `<li><span class="d">${fmt(e.d, { day: 'numeric', month: 'short', ...(e.d.slice(0, 4) !== todayStr().slice(0, 4) ? { year: 'numeric' } : {}) })}</span>
        <span class="v">${fmtNum(e.v)}${u}</span>
        <span class="delta ${before ? (e.v > before.v ? 'up' : e.v < before.v ? 'down' : '') : ''}">${before ? fmtDelta(e.v - before.v) : 'start'}</span>
        <button type="button" class="icon-btn" data-action="del-reading" data-id="${t.id}:${e.d}" aria-label="Remove this value">${icon('close')}</button></li>`;
    }).join('')}</ul>${log.length > recent.length ? `<p class="hint">${log.length - recent.length} older value${log.length - recent.length === 1 ? '' : 's'} not shown</p>` : ''}` : ''}
    <div class="row">
      <label>Unit<input type="text" value="${esc(unit)}" data-bind="tasks:${t.id}:progress.unit" placeholder="accounts, pages, km…"></label>
      <label>Target<input type="text" inputmode="decimal" value="${target != null ? target : ''}" data-bind="tasks:${t.id}:progress.target" placeholder="Optional"></label>
    </div>
  </div>`;
}
/** Log what's in the sheet's value field. "+50" / "-3" add to the last value. */
function addReading(id) {
  const t = store.get('tasks', id), input = $('.pp-input', taskDlg);
  if (!t || !input) return;
  const raw = input.value.trim();
  const n = parseNum(raw);
  if (n == null) { input.focus(); return toast('Type a number, like 1200 or +50'); }
  const last = progressInfo(t).last;
  const value = /^[+-]/.test(raw) && last ? last.v + n : n;
  const date = $('.pp-date', taskDlg)?.value || todayStr();
  store.logProgress(id, value, date);
  openTask(id);
  $('.pp-input', taskDlg)?.focus();
  const after = store.get('tasks', id);
  if (after.repeat && after.due) toast(`Logged · next check-in ${dueInfo(after.due).label}`);
}
taskDlg.addEventListener('close', render);
taskDlg.addEventListener('click', (e) => { if (e.target === taskDlg) taskDlg.close(); });

const actions = {
  toggle(id) {
    const t = store.get('tasks', id);
    const wasDone = t.done;
    store.toggleTask(id);
    const next = !wasDone && t.nextId && store.get('tasks', t.nextId);
    if (next) toast(`Next one: ${dueInfo(next.due).label}`);
    if (taskDlg.open && $('[data-task]', taskDlg)?.dataset.task === id) openTask(id);
  },
  'task-menu': openTask,
  'log-progress'(id) { openTask(id); $('.pp-input', taskDlg)?.focus(); },
  'add-reading': addReading,
  'del-reading'(arg) { const [id, d] = arg.split(':'); store.removeReading(id, d); openTask(id); },
  'del-task'(id) { store.remove('tasks', id); taskDlg.close(); },
  'capture-kind'(k) { ui.capture = k; ui.focus = '[data-capture] input'; render(); },
  filter(id) { ui.taskFilter = id; render(); },
  'show-done'() { ui.showDone = !ui.showDone; render(); },
  'show-later'() { ui.showLater = !ui.showLater; render(); },
  'new-project'() {
    const p = store.add('projects', { name: '', color: 'sage', description: '', status: 'active' });
    ui.focus = '.h1-input';
    location.hash = `#/project/${p.id}`;
  },
  'paste-recipe': openRecipePaste,
  'quick-task': openQuickTask,
  'close-sheet'() { taskDlg.close(); },
  'new-note'(arg) {
    const [kind, projectId] = arg.split(':');
    const n = store.add('notes', { kind, title: '', body: '', projectId: projectId || null, tags: [] });
    ui.focus = '.h1-input';
    location.hash = `#/note/${n.id}`;
  },
  color(arg) { const [id, c] = arg.split(':'); store.patch('projects', id, { color: c }); },
  rate(arg) {
    const [id, r] = arg.split(':');
    const n = store.get('notes', id);
    store.patch('notes', id, { rating: n.rating === +r ? 0 : +r });
  },
  'del-note'(id) { if (confirm('Delete this note?')) { store.remove('notes', id); location.hash = '#/notes'; } },
  'del-project'(id) {
    if (!confirm('Delete this project? Its tasks and notes are kept, just unlinked.')) return;
    store.all('tasks').filter((t) => t.projectId === id).forEach((t) => store.patch('tasks', t.id, { projectId: null }, true));
    store.all('notes').filter((n) => n.projectId === id).forEach((n) => store.patch('notes', n.id, { projectId: null }, true));
    store.remove('projects', id);
    location.hash = '#/projects';
  },
  settings() { ui.signin.error = ''; ui.signin.notice = ''; setDlg.innerHTML = settingsHTML(); setDlg.showModal(); },
  'close-settings'() { setDlg.close(); },
  'set-theme'(t) { store.setting('theme', t); applyTheme(); refreshSettings(); },
  'sync-now'() { sync.syncNow(); },
  async 'sign-out'() { if (confirm('Sign out? Everything stays on this device.')) await sync.signOut(); },
  'signin-mode'(mode) { ui.signin = { ...ui.signin, mode, error: '', notice: '' }; refreshSettings(); },
  async 'cal-feed'(what) {
    if (what === 'copy') { if (await copyText(feedURL(ui.calFeed.token))) toast('Calendar link copied'); return; }
    if (what === 'reset' && !confirm('Make a new link? The old one stops working, so calendars that use it need the new link.')) return;
    if (what === 'off' && !confirm('Turn off the calendar link? Calendars that use it stop updating.')) return;
    ui.calFeed = { ...ui.calFeed, busy: true, error: '' }; refreshSettings();
    try {
      if (what === 'off') { await sync.calendarOff(); ui.calFeed = {}; }
      else ui.calFeed = { token: await sync.calendarToken(what === 'reset') };
    } catch (e) {
      ui.calFeed = { ...ui.calFeed, busy: false, error: navigator.onLine ? 'Could not reach the server. Try again in a moment.' : 'You’re offline.' };
      console.error(e);
    }
    refreshSettings();
  },
  export() {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `logbook-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  },
  import() { $('#importFile').click(); },
  search: openSearch,
};

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-action]');
  if (a) { e.preventDefault(); actions[a.dataset.action]?.(a.dataset.id, a); return; }
  // click-to-edit prose
  const ed = e.target.closest('.prose[data-edit]');
  if (ed && !e.target.closest('a')) startEdit(ed);
});

function startEdit(el) {
  const [coll, id, field] = el.dataset.edit.split(':');
  const rec = store.get(coll, id);
  const ta = document.createElement('textarea');
  ta.className = 'prose-edit';
  ta.value = rec[field] || '';
  ta.placeholder = el.dataset.placeholder;
  ta.dataset.bind = el.dataset.edit;
  el.replaceWith(ta);
  autosize(ta);
  ta.focus();
  ta.addEventListener('blur', () => {
    el.innerHTML = md(store.get(coll, id)?.[field]);
    ta.replaceWith(el);
  }, { once: true });
}

const LIVE = (el) => el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['date', 'checkbox'].includes(el.type));
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.tagName === 'TEXTAREA') autosize(el);
  if (el.classList.contains('write-area')) {
    document.body.classList.add('typing');
    $('#wc').textContent = words(el.value);
    keepRoomBelow(el);
  }
  if (el.dataset.day) return store.setDay(el.dataset.day, el.value);
  const b = el.dataset.bind;
  if (!b || !LIVE(el)) return;
  const [coll, id, field] = b.split(':');
  let changes = { [field]: el.value };
  if (field.startsWith('progress.')) {
    const rec = store.get(coll, id), key = field.slice(9);
    changes = { progress: { ...rec.progress, [key]: key === 'target' ? parseNum(el.value) : el.value.trim() } };
  }
  if (field === 'tags') changes.tags = el.value.split(',').map((s) => s.trim()).filter(Boolean);
  if (field === 'time') {
    const rec = store.get(coll, id);
    const form = el.closest('form');
    changes.time = el.value || null;
    if (changes.time && !rec?.due) { changes.due = todayStr(); const d = form?.querySelector('input[data-bind$=":due"]'); if (d) d.value = changes.due; }
    if (changes.time && rec?.remind === undefined) { changes.remind = DEFAULT_REMIND; const r = form?.querySelector('select[data-bind$=":remind"]'); if (r) r.value = String(DEFAULT_REMIND); }
  }
  if (field === 'repeat') {
    const n = parseInt(el.value, 10);
    changes.repeat = n > 0 ? Math.min(n, 365) : null;
    // A repeating task needs a start date; default to today. A progress task's next check-in counts from its last value.
    const rec = store.get(coll, id), last = isProgress(rec) && progressInfo(rec).last;
    if (changes.repeat && (last || !rec?.due)) {
      changes.due = last ? addDays(last.d, changes.repeat) : todayStr();
      const dateInput = el.closest('form')?.querySelector('input[data-bind$=":due"]');
      if (dateInput) dateInput.value = changes.due;
    }
  }
  store.patch(coll, id, changes, true);
  if (coll === 'projects') renderSidebar();
});

document.addEventListener('change', (e) => {
  const el = e.target, b = el.dataset.bind;
  if (!b || LIVE(el)) return;
  const [coll, id, field] = b.split(':');
  const value = field === 'remind' ? (el.value === '' ? null : Number(el.value)) : el.value || null;
  store.patch(coll, id, { [field]: value });
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
  if (e.key === 'Enter' && e.target.classList?.contains('task-title')) e.target.blur();
  if (e.key === 'Enter' && e.target.classList?.contains('pp-input')) { e.preventDefault(); addReading($('[data-task]', taskDlg)?.dataset.task); }
  if (e.key === 'Escape' && e.target.classList?.contains('prose-edit')) e.target.blur();
  if (e.key === 'Escape' && document.body.classList.contains('focus-mode') && !$('dialog[open]')) location.hash = ui.backHash;
});
// Writing space: the header fades while you type and returns when you move the pointer.
['mousemove', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => document.body.classList.remove('typing'), { passive: true }));

document.addEventListener('paste', (e) => {
  const f = e.target.closest?.('[data-capture]');
  if (!f || f.dataset.kind !== 'recipe') return;
  const text = e.clipboardData?.getData('text') || '';
  if (!text.trim().includes('\n') && !/^https?:\/\/\S+$/.test(text.trim())) return;
  e.preventDefault();
  addRecipe(text, f.dataset.project || null);
});

/** Add a task from a line of text ("call mum tomorrow 18:00", "water plants every 3 days") and say where it went. */
function addTask(text, { project = '', due = '', quiet = false } = {}) {
  const p = parseTask(text);
  const when = p.due || due || (p.repeat || p.time ? todayStr() : null);
  store.add('tasks', { title: p.title, done: false, projectId: project || null, due: when, time: p.time, remind: p.time ? DEFAULT_REMIND : null, notes: '', repeat: p.repeat });
  const bits = [p.time && `${dueInfo(when).label} at ${p.time}, reminder 15 min before`, p.repeat && `repeats ${repeatLabel(p.repeat)}`].filter(Boolean);
  if (bits.length) toast(bits.join(' · ').replace(/^./, (c) => c.toUpperCase()) + (route().view === 'tasks' && isScheduled(p) ? ' — in Scheduled' : ''));
  else if (p.due && p.due !== due) toast(`Planned for ${dueInfo(p.due).label}` + (route().view === 'tasks' && isScheduled({ due: p.due }) ? ' — in Scheduled' : ''));
  else if (!quiet) toast(when ? `Added for ${dueInfo(when).label}` : 'Added to Tasks');
}

/** Sidebar "Add task": a quick sheet from anywhere; on a project page the task goes to that project. */
function openQuickTask() {
  const { view, arg } = route();
  const here = view === 'project' ? store.get('projects', arg) : null;
  const projects = store.all('projects').filter((p) => p.status === 'active' || p.id === here?.id);
  taskDlg.innerHTML = `<form class="sheet quick-task" data-quick-task>
    <input class="sheet-title" name="text" placeholder="Add a task…" autocomplete="off" enterkeyhint="done">
    <p class="hint">Try “tomorrow”, “friday 14:00” or “every 7 days”.</p>
    <div class="row">
      <label>Project<select name="project"><option value="">— None</option>${projects.map((p) => `<option value="${p.id}" ${here?.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    </div>
    <div class="sheet-actions"><button type="button" class="btn" data-action="close-sheet">Cancel</button><button class="btn primary">Add task</button></div>
  </form>`;
  taskDlg.showModal();
  $('input', taskDlg).focus();
}

document.addEventListener('submit', (e) => {
  const sf = e.target.closest('[data-signin]');
  if (sf) { e.preventDefault(); handleSignin(sf); return; }
  const qt = e.target.closest('[data-quick-task]');
  if (qt) { e.preventDefault(); const text = qt.text.value.trim(); if (text) { addTask(text, { project: qt.project.value, quiet: !!qt.project.value && route().arg === qt.project.value }); taskDlg.close(); } return; }
  const rp = e.target.closest('[data-recipe-paste]');
  if (rp) { e.preventDefault(); const text = rp.text.value.trim(); if (text) { taskDlg.close(); addRecipe(text); } return; }
  const f = e.target.closest('[data-capture]');
  if (!f) return;
  e.preventDefault();
  const text = f.text.value.trim();
  if (!text) return;
  const { kind, project, due } = f.dataset;
  if (kind === 'progress') {
    f.text.value = '';
    addProgress(text, project);
  } else if (kind === 'task') {
    addTask(text, { project, due, quiet: true });
    ui.focus = '[data-capture] input';
    render();
  } else {
    const n = store.add('notes', { kind, title: text, body: '', projectId: project || null, tags: [], ...(kind === 'book' ? { bookStatus: 'want', author: '', rating: 0 } : {}),
      ...(kind === 'recipe' ? { body: RECIPE_TEMPLATE, serves: '', cookTime: '', source: '' } : {}) });
    location.hash = `#/note/${n.id}`;
  }
});

$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!confirm('Replace everything here with this backup?')) return;
  try { store.importJSON(await file.text()); toast('Backup restored'); } catch (err) { alert(err.message); }
  e.target.value = '';
});

// ── Search ───────────────────────────────────────────────────
const sDlg = $('#searchDialog'), sIn = $('#searchInput'), sRes = $('#searchResults');
function openSearch() { sIn.value = ''; sRes.innerHTML = ''; sDlg.showModal(); sIn.focus(); }
/** Open a search result: tasks pop up in place (done ones included); everything else is a page. */
function openResult(a) {
  sDlg.close();
  if (a.dataset.task) openTask(a.dataset.task);
  else location.hash = a.getAttribute('href');
}
sDlg.addEventListener('click', (e) => {
  if (e.target === sDlg) return sDlg.close();
  const a = e.target.closest('a');
  if (a) { e.preventDefault(); openResult(a); }
});
sRes.addEventListener('mousemove', (e) => {
  const a = e.target.closest('a');
  if (a && !a.classList.contains('sel')) $$('a', sRes).forEach((x) => x.classList.toggle('sel', x === a));
});
sIn.addEventListener('input', () => {
  const q = sIn.value.trim().toLowerCase();
  if (!q) { sRes.innerHTML = ''; return; }
  const hit = (...s) => s.some((x) => String(x || '').toLowerCase().includes(q));
  const r = [];
  store.all('projects').forEach((p) => hit(p.name, p.description) && r.push([`#/project/${p.id}`, 'projects', p.name, 'Project']));
  store.all('notes').forEach((n) => hit(n.title, n.body, n.author, n.source, (n.tags || []).join(' ')) && r.push([`#/note/${n.id}`, KINDS[n.kind]?.icon || 'notes', n.title || 'Untitled', KINDS[n.kind]?.label]));
  const ts = store.all('tasks').filter((t) => hit(t.title, t.notes)).sort((a, b) => a.done - b.done || sortOpen(a, b));
  ts.forEach((t) => {
    const p = t.projectId && store.get('projects', t.projectId);
    const where = p ? ` · ${p.name}` : '';
    const when = t.doneAt ? ' ' + fmt(tsDay(t.doneAt), { day: 'numeric', month: 'short' }) : '';
    r.push(['#', t.done ? 'check' : 'tasks', t.title, (t.done ? 'Done' + when : isProgress(t) ? `Progress · ${fmtNum(progressInfo(t).last?.v)}` : isScheduled(t) ? 'Scheduled' : 'Task') + where, t.id]);
  });
  Object.entries(store.data.days).forEach(([d, v]) => hit(v.body) && r.push([`#/write/${d}`, 'journal', fmt(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), plain(v.body, 40)]));
  sRes.innerHTML = r.slice(0, 30).map(([h, i, t, s, task], k) => `<li><a href="${h}" class="${k ? '' : 'sel'}"${task ? ` data-task="${task}"` : ''}>${icon(i)}<span class="t">${esc(t)}</span><small>${esc(s)}</small></a></li>`).join('')
    || '<li class="empty" style="padding:10px 12px">Nothing found</li>';
});
sIn.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); const a = $('a.sel', sRes); if (a) openResult(a); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const all = $$('a', sRes);
    if (!all.length) return;
    const i = all.findIndex((x) => x.classList.contains('sel'));
    const n = (i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length;
    all.forEach((x, k) => x.classList.toggle('sel', k === n));
    all[n].scrollIntoView({ block: 'nearest' });
  }
});

// ── Settings & sync ──────────────────────────────────────────
const setDlg = $('#settingsDialog');
setDlg.addEventListener('click', (e) => { if (e.target === setDlg) setDlg.close(); });

const timeAgo = (ts) => {
  const s = (Date.now() - ts) / 1000;
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : `at ${new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}`;
};

function syncState() {
  if (!sync.configured) return ['local', 'Saved on this device'];
  return ({
    'signed-out': ['local', 'Sign in to sync'], syncing: ['busy', 'Syncing…'], idle: ['ok', 'Synced'],
    offline: ['warn', 'Offline · saved here'], error: ['err', 'Sync problem'],
  })[sync.status] || ['busy', 'Connecting…'];
}

function settingsHTML() {
  const [, label] = syncState();
  let body;
  if (!sync.configured) {
    body = '<p class="subtle">Sync isn’t set up yet. Add your Supabase URL and key to <code>config.js</code> (see the README). Until then everything is saved on this device.</p>';
  } else if (sync.user) {
    body = `<p>Signed in as <strong>${esc(sync.user.email)}</strong></p>
      <p class="subtle">${label}${sync.lastSynced ? ` · last synced ${timeAgo(sync.lastSynced)}` : ''}</p>
      ${sync.status === 'error' ? `<p class="err">${esc(sync.error)}</p>` : ''}
      ${pushActive() ? '<p class="hint">Reminders arrive as push notifications, also for things you add on another device.</p>' : ''}
      <div class="row"><button class="btn" data-action="sync-now">Sync now</button><button class="btn" data-action="sign-out">Sign out</button></div>`;
  } else {
    const up = ui.signin.mode === 'signup';
    const email = ui.signin.email || localStorage.getItem('logbook:email') || '';
    body = `${ui.signin.notice ? `<p class="notice">${esc(ui.signin.notice)}</p>` : `<p class="subtle">${up
        ? 'Create your account once. After that, sign in with it on each device.'
        : 'Sign in to keep your laptop and phone in sync.'}</p>`}
      <form class="stack-form" data-signin>
        <input name="email" type="email" autocomplete="username" placeholder="Email" value="${esc(email)}" required>
        <input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'Choose a password (8+ characters)' : 'Password'}" minlength="${up ? 8 : 1}" required>
        <button class="btn primary">${up ? 'Create account' : 'Sign in'}</button>
      </form>
      <button class="link-btn" data-action="signin-mode" data-id="${up ? 'signin' : 'signup'}">${up ? 'I already have an account' : 'First time here? Create your account'}</button>`;
  }
  if (ui.signin.error && !sync.user) body += `<p class="err">${esc(ui.signin.error)}</p>`;
  const theme = store.setting('theme');
  return `<div class="sheet settings">
    <div class="sheet-head"><h3>Settings</h3><button class="icon-btn" data-action="close-settings" aria-label="Close">${icon('close')}</button></div>
    <div class="set-block"><h2>Sync</h2>${body}</div>
    ${sync.user ? `<div class="set-block"><h2>Calendar</h2>${calendarHTML()}</div>` : ''}
    <div class="set-block"><h2>Appearance</h2><div class="seg">${['auto', 'light', 'dark'].map((t) => `<button class="${theme === t ? 'on' : ''}" data-action="set-theme" data-id="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>
    <div class="set-block"><h2>Backup</h2><div class="row"><button class="btn" data-action="export">${icon('download')} Export</button><button class="btn" data-action="import">${icon('upload')} Import</button></div></div>
  </div>`;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const ta = Object.assign(document.createElement('textarea'), { value: text });
  ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  document.body.appendChild(ta); ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

// The feed is served by the live site, also when the app runs from the iOS bundle or localhost.
const FEED_ORIGIN = 'https://logbook.puzzel.org';
const feedURL = (token) => `${FEED_ORIGIN}/api/calendar?t=${token}`;

/** Settings → Calendar: a secret link to your appointments, for Google or Apple Calendar to subscribe to. */
function calendarHTML() {
  const f = ui.calFeed || {};
  if (!f.token) {
    return `<p class="subtle">Show your appointments in Google Calendar or Apple Calendar. They follow along as you add or change them here.</p>
      ${f.error ? `<p class="err">${esc(f.error)}</p>` : ''}
      <div class="row"><button class="btn" data-action="cal-feed" data-id="get" ${f.busy ? 'disabled' : ''}>${icon('calendar')} ${f.busy ? 'Getting link…' : 'Get calendar link'}</button></div>`;
  }
  const url = feedURL(f.token), webcal = url.replace(/^https:/, 'webcal:');
  return `<input class="feed-url" readonly value="${esc(url)}" aria-label="Calendar link" onclick="this.select()">
    <div class="row">
      <a class="btn primary" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener">Add to Google Calendar</a>
      <a class="btn" href="${esc(webcal)}">Apple Calendar</a>
      <button class="btn" data-action="cal-feed" data-id="copy">Copy</button>
    </div>
    <p class="hint">Keep this link private: anyone who has it can see your appointments. Google checks it for changes every few hours. Appointments without a length show as 1 hour.</p>
    ${f.error ? `<p class="err">${esc(f.error)}</p>` : ''}
    <div class="row"><button class="link-btn" data-action="cal-feed" data-id="reset" ${f.busy ? 'disabled' : ''}>New link</button><button class="link-btn" data-action="cal-feed" data-id="off" ${f.busy ? 'disabled' : ''}>Turn off</button></div>`;
}

function refreshSettings() {
  if (!setDlg.open) return;
  setDlg.innerHTML = settingsHTML();
}

const friendlyAuthError = (msg = '') =>
  /invalid login credentials/i.test(msg) ? 'That email and password don’t match.'
  : /email not confirmed/i.test(msg) ? 'Please confirm your email first: tap the link in the email from Supabase, then sign in.'
  : /rate limit/i.test(msg) ? 'Too many emails sent for now. Try again in a little while.'
  : msg || 'Something went wrong.';

async function handleSignin(form) {
  $('button', form).disabled = true;
  const email = form.email.value.trim();
  const password = form.password.value;
  ui.signin = { ...ui.signin, email, error: '', notice: '' };
  localStorage.setItem('logbook:email', email);
  try {
    if (ui.signin.mode === 'signup') {
      const { signedIn } = await sync.signUp(email, password);
      if (!signedIn) ui.signin = { mode: 'signin', email, error: '', notice: 'Almost there. Open the email from Supabase and tap the confirmation link (on any device). Then sign in here.' };
    } else {
      await sync.signIn(email, password);
      ui.signin = { mode: 'signin', email, error: '', notice: '' };
      toast('Signed in · syncing');
    }
  } catch (err) {
    ui.signin.error = friendlyAuthError(err.message);
  }
  refreshSettings();
}

function onSyncChange() {
  const [state, label] = syncState();
  document.documentElement.dataset.sync = state;
  $$('.sync-label').forEach((el) => { el.textContent = label; });
  if (!setDlg.contains(document.activeElement) || !document.activeElement.matches('input')) refreshSettings();
}

// ── Boot ─────────────────────────────────────────────────────
function applyTheme() {
  const t = store.setting('theme');
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = t;
}
$$('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon); });
applyTheme();
store.subscribe(onStoreChange);
window.addEventListener('hashchange', () => { ui.showDone = false; render(); window.scrollTo(0, 0); });
render();
sync.on(onSyncChange);
onSyncChange();
sync.init();
initNotifications();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
