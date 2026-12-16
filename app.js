import { store, todayStr, addDays, addMonths, nextDue } from './store.js';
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
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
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
  progress: '<path d="m3.5 16.5 5.5-5.5 4 4 7.5-7.5"/><path d="M15 7.5h5.5V13"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

const KINDS = {
  note: { label: 'Note', plural: 'Notes', icon: 'notes' }, idea: { label: 'Idea', plural: 'Ideas', icon: 'idea' },
  book: { label: 'Book', plural: 'Books', icon: 'book' }, recipe: { label: 'Recipe', plural: 'Recipes', icon: 'recipe' },
};
const RECIPE_TEMPLATE = '## Ingredients\n- [ ] \n\n## From the pantry\n- [ ] \n\n## Method\n1. ';
/** Staples you usually have at home (salt, oil, dried spices…), as opposed to what you need to buy. English and Dutch. */
function isPantryItem(text) {
  // "freshly ground pepper" / "vers gemalen peper" is still pantry pepper, not a fresh ingredient.
  const t = ` ${String(text).toLowerCase().replace(/\[[ x]\]/g, '').replace(/\b(freshly|vers)\s*gemalen\b|\bfreshly\s+ground\b/g, 'ground')} `;
  // Herbs, fresh or dried, count as pantry: they come from the garden or the windowsill, not the shop.
  // Fresh basil is the exception and stays on the shopping list (dried basil is caught further down).
  if (/\b(parsley|coriander|cilantro|mint|dill|chives|thyme|rosemary|sage|tarragon|chervil|peterselie|koriander|munt|dille|bieslook|tijm|rozemarijn|salie|dragon|kervel)\b/.test(t)) return true;
  if (/\bsugar snap|\bcloves? (of )?garlic|\b(fresh|vers|verse|bunch|bos|sprigs?|takjes?|handful|handvol)\b/.test(t)) return false;
  if (/\bin (olive |sunflower )?oil\b|\bop (olijf)?olie\b/.test(t)) return false; // tuna in oil, sun-dried tomatoes in oil
  if (/\b(pepper|peper)\b/.test(t) && !/\b(bell|red|green|yellow|orange|sweet|scotch|jalape\w*|chil+i|rode|groene|gele|spaanse)\s+(pepper|peper)|\b(peppers|pepers)\b/.test(t)) return true;
  return [
    /\bsalt\b/, /zout\b/, /\b(olive|vegetable|sunflower|rapeseed|canola|sesame|coconut|cooking|neutral)?\s*oil\b/, /olie\b/,
    /\bvinegar\b/, /azijn\b/, /\bsugar\b/, /suiker\b/, /\b(plain |all-purpose |self-raising )?flour\b/, /\bbloem\b/,
    /\bbaking (powder|soda)\b/, /\bbicarbonate\b/, /\b(cornstarch|cornflour|maizena)\b/, /bakmeel\b/, /\bstock (cube|powder)\b/, /bouillon/,
    /\bhoney\b/, /\bhoning\b/, /\b(mustard|mosterd)\b/, /\bwater\b/,
    /\b(soy|soya|fish|worcestershire)\s*sauce\b/, /(soja|vis|oester|worcestershire)saus\b/, /\b(oyster sauce|ketjap|sambal|sriracha|tabasco|balsamico|balsamic|ketchup)\b/, /ketchup\b/,
    /poeder\b/, /vlokken\b/, /\b(chil+i|red pepper) flakes\b/, /\bpowder\b/,
    /\b(cumin|komijn|turmeric|kurkuma|nutmeg|nootmuskaat|garam masala|curry powder|kerrie|ras el hanout|cardamom|cloves|star anise|steranijs|allspice|piment|sumac|sumak|za'?atar)\b/,
    /\b(cayenne|kardemom|kruidnagel)/, /kaneel|\bcinnamon\b/, /\b(smoked|sweet|hot|ground) paprika\b|^\s*\S*\s*(tsp|tl|theelepel)\b.*\bpaprika\b/,
    /\b(ground|seeds?|gemalen)\b.*\b(coriander|koriander|ginger|gember|fennel|venkel|mustard|cumin)\b|\b(coriander|koriander|fennel|venkel|mustard|cumin|sesame|sesam)\s*(seeds?|zaad)\b|zaad\b/,
    /\b(bay|laurel) lea(f|ves)\b|laurier/, /\boregano\b/, /\b(italian|mixed|provençal|provencal) herbs\b|\b(italiaanse|provençaalse|provencaalse) kruiden\b|\bherbes de provence\b/,
    /\b(dried|gedroogde?)\s+(herbs|thyme|tijm|rosemary|rozemarijn|basil|basilicum|parsley|peterselie|dill|dille|mint|munt|sage|salie|chil+is?|kruiden)\b/, /\bvanilla (extract|essence)\b|vanille-?extract/,
  ].some((re) => re.test(t));
}
/** Move pantry staples out of the Ingredients section into their own "From the pantry" section, so Ingredients reads as a shopping list. */
function splitPantry(body) {
  const lines = String(body || '').split('\n');
  const head = (l) => (l.match(/^#+\s+(.*)/) || [])[1];
  if (lines.some((l) => /^(from the )?pantry|voorraad/i.test(head(l) || ''))) return body;
  const start = lines.findIndex((l) => /^(ingredi|benodigd)/i.test(head(l) || ''));
  if (start < 0) return body;
  let end = start + 1;
  // Sub-headings ("For the sauce") stay inside the ingredients; method/notes end it.
  while (end < lines.length && !(head(lines[end]) && /^(method|instruction|direction|step|stappen|prep|bereiding|werkwijze|notes?|notities|tips?|to serve|serving)/i.test(head(lines[end])))) end++;
  const keep = [], pantry = [];
  for (let i = start + 1; i < end; i++) {
    const m = lines[i].match(/^\s*[-*]\s+(?:\[[ x]\]\s+)?(.*)/i);
    if (m && m[1].trim() && isPantryItem(m[1])) pantry.push(/\[[ x]\]/i.test(lines[i]) ? lines[i].trim() : `- [ ] ${m[1]}`);
    else keep.push(lines[i]);
  }
  if (!pantry.length) return body;
  while (keep.length && !keep[keep.length - 1].trim()) keep.pop();
  const dutch = /^(ingrediënten|benodigd)/i.test(head(lines[start]));
  return [...lines.slice(0, start + 1), ...keep, '', dutch ? '## Uit de voorraadkast' : '## From the pantry', ...pantry, '', ...lines.slice(end)].join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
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
  const metaOnly = (l) => l.length < 90 && (serves || cookTime) && /\b(serves|servings|yield|porties|personen|voor \d|total|time|tijd|prep|cook)\b/i.test(l) && !/^\s*([-*•]|\d+[.)])\s/.test(l);
  const HEAD = /^(?:#+\s*)?\**\s*(ingredients?|ingrediënten|benodigdheden|method|instructions?|directions?|steps|stappen|preparation|bereiding|bereidingswijze|werkwijze|notes?|notities|tips?|to serve|serving|(?:from the )?pantry|voorraad\w*)\b.*$/i;
  let section = '';
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], t = l.trim();
    if (metaOnly(l)) continue;
    const h = t.match(HEAD);
    if ((h && t.length < 40) || /^#+\s/.test(t)) {
      section = h && /^(ingredi|benodigd|from the pantry|pantry|voorraad)/i.test(h[1]) ? 'ingredients' : h && /^(method|instruction|direction|step|stappen|prep|bereiding|werkwijze)/i.test(h[1]) ? 'steps' : '';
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
  const body = splitPantry(out.join('\n').replace(/\n{3,}/g, '\n\n').trim());
  return { title, body, serves, cookTime, source };
}
function addRecipe(text, projectId = null) {
  const r = parseRecipe(text);
  const n = store.add('notes', { kind: 'recipe', title: r.title, body: r.body, serves: r.serves, cookTime: r.cookTime, source: r.source, pantrySplit: true, projectId, tags: [] });
  if (!r.title) ui.focus = '.h1-input';
  location.hash = `#/note/${n.id}`;
}
function openRecipePaste() {
  taskDlg.innerHTML = `<form class="sheet" data-recipe-paste>
    <h3 class="sheet-title" style="margin:0">Paste a recipe</h3>
    <textarea name="text" style="min-height:240px" placeholder="Paste the recipe text (Claude's Copy button works), a link, or both. It's saved and opened as soon as you paste. The first line becomes the name."></textarea>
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

const repeatLabel = (n, months) => months ? (months === 1 ? 'monthly' : months === 3 ? 'quarterly' : months === 12 ? 'yearly' : `every ${months} months`)
  : n === 1 ? 'daily' : n === 7 ? 'weekly' : n % 7 === 0 ? `every ${n / 7} weeks` : `every ${n} days`;
/** Short form for a task row's chip. */
const repeatShort = (t) => t.repeatMonths ? (t.repeatMonths === 1 ? 'monthly' : t.repeatMonths === 12 ? 'yearly' : `${t.repeatMonths}mo`)
  : t.repeat === 1 ? 'daily' : t.repeat === 7 ? 'weekly' : t.repeat + 'd';

// ── Quick-add parsing: "Dentist #health next fri at 2pm every 2 weeks" ──
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_WORDS = {
  sunday: 0, sun: 0, zondag: 0, monday: 1, mon: 1, maandag: 1, tuesday: 2, tue: 2, tues: 2, dinsdag: 2,
  wednesday: 3, wed: 3, woensdag: 3, thursday: 4, thu: 4, thur: 4, thurs: 4, donderdag: 4,
  friday: 5, fri: 5, vrijdag: 5, saturday: 6, sat: 6, zaterdag: 6,
};
const MONTH_WORDS = {
  jan: 0, january: 0, januari: 0, feb: 1, february: 1, februari: 1, mar: 2, march: 2, maart: 2, mrt: 2,
  apr: 3, april: 3, may: 4, mei: 4, jun: 5, june: 5, juni: 5, jul: 6, july: 6, juli: 6,
  aug: 7, august: 7, augustus: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, okt: 9, oktober: 9,
  nov: 10, november: 10, dec: 11, december: 11,
};
const DAY_RE = Object.keys(DAY_WORDS).sort((a, b) => b.length - a.length).join('|');
const MONTH_RE = Object.keys(MONTH_WORDS).sort((a, b) => b.length - a.length).join('|');
const ymd = (y, m, d) => todayStr(new Date(y, m, d, 12));
/** The next given weekday from today (today itself counts). */
const nextWeekday = (wd, from = todayStr()) => addDays(from, (wd - asDate(from).getDay() + 7) % 7);
/** Monday-based week: "next friday" is the Friday of next week. */
const weekdayNextWeek = (wd) => {
  const t = todayStr(), mondayNext = addDays(t, 7 - ((asDate(t).getDay() + 6) % 7));
  return addDays(mondayNext, (wd + 6) % 7);
};
/** A day and month without a year means the next time that date comes round. */
function dateFrom(day, month, year) {
  if (!(month >= 0 && month < 12 && day >= 1 && day <= 31)) return null;
  const t = todayStr();
  if (year != null) { year = +year; if (year < 100) year += 2000; return ymd(year, month, day); }
  const y = +t.slice(0, 4), s = ymd(y, month, day);
  return s < t ? ymd(y + 1, month, day) : s;
}
const hhmm = (h, m = 0) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/** Blank out one match, keeping every other character where it was so the spans still line up with the typed text. */
const blank = (text, i, len) => text.slice(0, i) + ' '.repeat(len) + text.slice(i + len);
let parseHits = null; // filled while parsing: [start, end, kind] in the original text
function take(text, re, kind) {
  const m = text.match(re);
  if (!m) return [null, text];
  const lead = m[0].length - m[0].trimStart().length;
  parseHits?.push([m.index + lead - 1, m.index + m[0].length - 1, kind]);
  return [m, blank(text, m.index, m[0].length)];
}

/** "#side-project" / "#sideproject" / "#side" → that project. Exact names first, then a unique start of a name. */
const tagKey = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const projectTag = (p) => String(p.name || '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '');
function findProject(tag) {
  const k = tagKey(tag);
  if (!k) return null;
  const ps = store.all('projects').filter((p) => p.name);
  const exact = ps.filter((p) => tagKey(p.name) === k);
  if (exact.length) return exact.find((p) => p.status === 'active') || exact[0];
  const pre = ps.filter((p) => p.status !== 'done' && tagKey(p.name).startsWith(k));
  return pre.length === 1 ? pre[0] : null;
}
const HASHTAG_RE = /(^|\s)#([\p{L}\p{N}_-]+)(?=\s|$)/u;

/**
 * Read a line like "call mum #family tomorrow 18:00" or "water plants every 3 days".
 * Understands projects (#tag), dates (today, tomorrow, fri, next monday, in 3 days, next week,
 * 24 dec, 24/12, 2027-01-05, end of month…), times (14:30, 3pm, at 9, noon) and repeats (daily, every 2 weeks, every monday).
 * Returns the clean title plus whatever was found; parts not mentioned are null.
 */
function parseTask(text) {
  const hits = parseHits = [];
  let s = ` ${text} `, m, due = null, time = null, repeat = null, repeatMonths = null, project = null, unknownTag = null;
  const B = '(?=[\\s,.!?]|$)'; // word end

  // Project: the first #tag that names a project. An unknown tag stays in the title.
  const tags = [...s.matchAll(new RegExp(HASHTAG_RE.source, 'gu'))];
  for (const tm of tags) {
    const p = findProject(tm[2]);
    const at = tm.index + tm[1].length;
    if (p) { project = p; hits.push([at - 1, at - 1 + tm[2].length + 1, 'project']); s = blank(s, tm.index, tm[0].length); break; }
    if (!unknownTag) { unknownTag = tm[2]; hits.push([at - 1, at - 1 + tm[2].length + 1, 'unknown']); }
  }

  // Repeat
  [m, s] = take(s, new RegExp(`\\s(?:repeat\\s+)?every\\s+(${DAY_RE})${B}`, 'i'), 'repeat');
  if (m) { repeat = 7; due = nextWeekday(DAY_WORDS[m[1].toLowerCase()]); }
  if (!m) {
    // Calendar repeats: every month, every 2 months, quarterly, yearly (and Dutch). "every month on the 15th" also plans the 15th.
    [m, s] = take(s, /\s(?:repeat\s+)?(?:every\s+(\d+|other)\s+months?|(?:every|each)\s+month|monthly|elke\s+(\d+\s+)?maand(?:en)?|maandelijks|(?:every|each)\s+quarter|quarterly|per\s+kwartaal|(?:every|each)\s+year|yearly|annually|jaarlijks|elk\s+jaar)(?=[\s,.!?]|$)/i, 'repeat');
    if (m) {
      const w = m[0].toLowerCase();
      repeatMonths = /quarter|kwartaal/.test(w) ? 3 : /year|annual|jaar/.test(w) ? 12 : m[1] === 'other' ? 2 : +(m[1] || m[2] || 1);
      if (repeatMonths < 1 || repeatMonths > 24) repeatMonths = null;
      repeat = repeatMonths ? Math.min(repeatMonths * 30, 365) : null;
    }
  }
  if (!m) {
    [m, s] = take(s, /\s(?:repeat\s+)?(?:every\s+(\d+|other)\s+(days?|weeks?)|every\s+(day|week)|each\s+(day|week)|(daily|weekly|fortnightly|dagelijks|wekelijks)|every\s+(fortnight)|elke\s+(dag|week))(?=[\s,.!?]|$)/i, 'repeat');
    if (m) {
      const n = m[1] === 'other' || /other/i.test(m[1] || '') ? 2 : +m[1] || 1;
      const unit = (m[2] || m[3] || m[4] || m[5] || m[6] || m[7] || '').toLowerCase();
      repeat = /fortnight/.test(unit) ? 14 : /wee?k/.test(unit) ? n * 7 : n;
      if (repeat < 1 || repeat > 365) repeat = null;
    }
  }

  // Time
  [m, s] = take(s, /\s(?:at\s+|om\s+|@\s*)?(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.)(?=[\s,.!?]|$)/i, 'time');
  if (m) { let h = +m[1] % 12; if (/p/i.test(m[3])) h += 12; time = hhmm(h, +(m[2] || 0)); }
  if (!time) {
    [m, s] = take(s, /\s(?:at\s+|om\s+|@\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(?:u|uur|h))?(?=[\s,.!?]|$)/i, 'time');
    if (m) time = hhmm(+m[1], +m[2]);
  }
  if (!time) {
    [m, s] = take(s, /\s(?:at|om|@)\s*([01]?\d|2[0-3])(?:\s*(?:u|uur|h|o'?clock))?(?=[\s,.!?]|$)/i, 'time');
    // "at 3" in a to-do almost always means the afternoon.
    if (m) { const h = +m[1]; time = hhmm(h >= 1 && h <= 6 ? h + 12 : h); }
  }
  if (!time) {
    [m, s] = take(s, /\s([01]?\d|2[0-3])\s*(?:u|uur|o'?clock)(?=[\s,.!?]|$)/i, 'time');
    if (m) time = hhmm(+m[1]);
  }
  if (!time) {
    [m, s] = take(s, /\s(?:at\s+)?(noon|midday|midnight)(?=[\s,.!?]|$)/i, 'time');
    if (m) time = /midnight/i.test(m[1]) ? '00:00' : '12:00';
  }
  if (!time) {
    [m, s] = take(s, /\sin\s+(an?|\d+)\s+(hours?|hrs?|minutes?|mins?)(?=[\s,.!?]|$)/i, 'time');
    if (m) {
      const n = /^an?$/i.test(m[1]) ? 1 : +m[1], d = new Date(Date.now() + n * (/^h/i.test(m[2]) ? 36e5 : 6e4));
      if (todayStr(d) === todayStr()) { time = hhmm(d.getHours(), d.getMinutes()); due = todayStr(); }
    }
  }

  // Date
  const t = todayStr(), year = +t.slice(0, 4);
  const rules = [
    [/\s(?:the\s+)?day\s+after\s+tomorrow(?=[\s,.!?]|$)|\sovermorgen(?=[\s,.!?]|$)/i, () => addDays(t, 2)],
    [/\s(?:today|tonight|this\s+(?:evening|afternoon|morning)|vandaag|vanavond)(?=[\s,.!?]|$)/i, () => t],
    [/\s(?:tomorrow|tmrw|tmr|tomorow|morgen)(?:\s+(?:morning|evening|afternoon|night))?(?=[\s,.!?]|$)/i, () => addDays(t, 1)],
    [/\s(?:yesterday|gisteren)(?=[\s,.!?]|$)/i, () => addDays(t, -1)],
    [/\sin\s+(an?|one|\d+)\s+(days?|weeks?|months?|years?|dagen|weken|maanden)(?=[\s,.!?]|$)/i, (m) => {
      const n = /^(an?|one)$/i.test(m[1]) ? 1 : +m[1], u = m[2].toLowerCase();
      return /^(day|dag)/.test(u) ? addDays(t, n) : /^(week|wek)/.test(u) ? addDays(t, n * 7) : /^(month|maand)/.test(u) ? addMonths(t, n) : addMonths(t, n * 12);
    }],
    [/\s(?:\d+|a|one)\s+(days?|weeks?)\s+from\s+now(?=[\s,.!?]|$)/i, (m) => addDays(t, (parseInt(m[0].trim(), 10) || 1) * (/week/i.test(m[1]) ? 7 : 1))],
    [new RegExp(`\\s(?:next|volgende)\\s+(${DAY_RE})${B}`, 'i'), (m) => weekdayNextWeek(DAY_WORDS[m[1].toLowerCase()])],
    [new RegExp(`\\s(?:this|on|op|deze)\\s+(${DAY_RE})${B}`, 'i'), (m) => nextWeekday(DAY_WORDS[m[1].toLowerCase()])],
    // Bare "sat" / "sun" are too often real words ("sun cream"); they need "on", "this" or "next".
    [new RegExp(`\\s(${DAY_RE.split('|').filter((w) => w !== 'sat' && w !== 'sun').join('|')})${B}`, 'i'), (m) => nextWeekday(DAY_WORDS[m[1].toLowerCase()])],
    [/\s(?:next\s+weekend)(?=[\s,.!?]|$)/i, () => weekdayNextWeek(6)],
    [/\s(?:this\s+|the\s+)?weekend(?=[\s,.!?]|$)/i, () => nextWeekday(6)],
    [/\s(?:next\s+week|volgende\s+week)(?=[\s,.!?]|$)/i, () => weekdayNextWeek(1)],
    [/\s(?:next\s+month|volgende\s+maand)(?=[\s,.!?]|$)/i, () => { const d = asDate(t); return ymd(d.getFullYear(), d.getMonth() + 1, 1); }],
    [/\s(?:next\s+year|volgend\s+jaar)(?=[\s,.!?]|$)/i, () => ymd(year + 1, 0, 1)],
    [/\s(?:(?:by\s+)?(?:the\s+)?end\s+of\s+(?:the\s+)?week|eow)(?=[\s,.!?]|$)/i, () => nextWeekday(5)],
    [/\s(?:(?:by\s+)?(?:the\s+)?end\s+of\s+(?:the\s+)?month|eom)(?=[\s,.!?]|$)/i, () => { const d = asDate(t); return ymd(d.getFullYear(), d.getMonth() + 1, 0); }],
    [/\s(?:on\s+)?(\d{4})-(\d{1,2})-(\d{1,2})(?=[\s,.!?]|$)/, (m) => ymd(+m[1], +m[2] - 1, +m[3])],
    // 24 dec, 24th of December 2027, 1 mei
    [new RegExp(`\\s(?:on\\s+|op\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th|e)?\\s+(?:of\\s+)?(${MONTH_RE})\\.?(?:,?\\s+(\\d{4}))?${B}`, 'i'), (m) => dateFrom(+m[1], MONTH_WORDS[m[2].toLowerCase()], m[3])],
    // Dec 24, December 24th, 2027
    [new RegExp(`\\s(?:on\\s+)?(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${B}`, 'i'), (m) => dateFrom(+m[2], MONTH_WORDS[m[1].toLowerCase()], m[3])],
    // 24/12, 24-12-2027 (day first)
    [/\s(?:on\s+|op\s+)?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?(?=[\s,.!?]|$)/, (m) => dateFrom(+m[1], +m[2] - 1, m[3])],
    // "on the 24th": this month, or next month once it has passed
    [/\s(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)(?=[\s,.!?]|$)/i, (m) => { const d = asDate(t); const s1 = ymd(d.getFullYear(), d.getMonth(), +m[1]); return +m[1] > 31 ? null : s1 < t ? ymd(d.getFullYear(), d.getMonth() + 1, +m[1]) : s1; }],
  ];
  for (const [re, fn] of rules) {
    const hit = s.match(re);
    if (!hit) continue;
    const d = fn(hit);
    if (!d) continue;
    due = d;
    const lead = hit[0].length - hit[0].trimStart().length;
    hits.push([hit.index + lead - 1, hit.index + hit[0].length - 1, 'date']);
    s = blank(s, hit.index, hit[0].length);
    break;
  }

  const title = s.replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,.-]+|[\s,-]+$/g, '').trim() || text.trim();
  parseHits = null;
  return { title, repeat, repeatMonths, due, time, project, unknownTag, hits: hits.sort((a, b) => a[0] - b[0]) };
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
  const pl = parseProgressLine(text);
  const p = parseProgress(pl.rest || text);
  const due = progressDue(pl, p.value != null ? todayStr() : null);
  const t = store.add('tasks', { title: p.title, done: false, projectId: pl.project?.id || project || null, due, time: null, remind: null, notes: '', repeat: pl.repeat, repeatMonths: pl.repeatMonths || null,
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

const ui = { completing: new Set(), entered: new Map(), capture: 'task', taskFilter: 'all', showDone: false, showLater: false, focus: null, backHash: '#/journal', pending: false, signin: { mode: 'signin', email: '', error: '', notice: '' } };

// ── Pieces ───────────────────────────────────────────────────
const projChip = (p) => p ? `<a class="chip proj" href="#/project/${p.id}" style="--c:${color(p.color)}">${esc(p.name)}</a>` : '';

function taskRow(t, { showProject = true } = {}) {
  const p = showProject && t.projectId && store.get('projects', t.projectId);
  // A task mid-completion animation already looks done, so a re-render in between doesn't flicker it back.
  if (ui.completing.has(t.id)) t = { ...t, done: true };
  // Just created: slide it in. A re-render mid-animation picks it up where it was (negative delay), not from the start.
  const now = Date.now();
  if (now - (t.created || 0) < 1500 && !ui.entered.has(t.id)) ui.entered.set(t.id, now);
  const age = ui.entered.has(t.id) ? now - ui.entered.get(t.id) : Infinity;
  const enter = age < 1400 ? ' entering' : '';
  const enterAt = enter && ` style="--enter-at:-${age}ms"`;
  const d = t.due && !t.done ? dueInfo(t.due) : null;
  if (isProgress(t)) return `<li class="task is-progress ${t.done ? 'done' : ''}${enter}"${enterAt}>
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="Finish tracking" title="${t.done ? 'Track again' : 'Finish tracking'}">${icon('check')}</button>
    <input class="task-title" value="${esc(t.title)}" data-bind="tasks:${t.id}:title" aria-label="What you track">
    <span class="task-meta">${projChip(p)}${progressMeta(t)}${d ? `<span class="chip ${d.cls}" title="Next check-in">${d.label}</span>` : ''}</span>
    ${t.done ? '' : `<button class="icon-btn log" data-action="log-progress" data-id="${t.id}" aria-label="Log a value" title="Log a value">${icon('plus')}</button>`}
    <button class="icon-btn more" data-action="task-menu" data-id="${t.id}" aria-label="Details">${icon('more')}</button>
  </li>`;
  return `<li class="task ${t.done ? 'done' : ''}${enter}"${enterAt}>
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="Complete">${icon('check')}</button>
    <input class="task-title" value="${esc(t.title)}" data-bind="tasks:${t.id}:title" aria-label="Task">
    <span class="task-meta">${projChip(p)}${d ? `<span class="chip ${d.cls}">${d.label}${t.time ? ` · ${t.time}` : ''}${t.time && t.remind != null ? icon('bell') : ''}</span>` : ''}${t.repeat && !t.done ? `<span class="chip" title="Repeats ${repeatLabel(t.repeat, t.repeatMonths)}">${icon('repeat')}${repeatShort(t)}</span>` : ''}${t.notes ? `<span class="chip" title="Has notes">${icon('pen')}</span>` : ''}</span>
    <button class="icon-btn copy" data-action="copy-task" data-id="${t.id}" aria-label="Copy text" title="Copy text">${icon('copy')}</button>
    <button class="icon-btn more" data-action="task-menu" data-id="${t.id}" aria-label="Details">${icon('more')}</button>
  </li>`;
}
const taskList = (ts, o) => ts.length ? `<ul class="tasks">${ts.map((t) => taskRow(t, o)).join('')}</ul>` : '';

// ── Smart task input: highlights what it understood (#project, dates, times, repeats) while you type ──
// The mirror's essential styles are inline: if an older styles.css is ever served with this app.js, it stays invisible instead of doubling the text.
const smartInput = (attrs, kind = 'task') => `<span class="hl-wrap" style="position:relative;display:flex;flex:1;min-width:0"><span class="hl" aria-hidden="true" style="position:absolute;inset:0;overflow:hidden;white-space:pre;color:transparent;pointer-events:none"></span><input ${attrs} data-smart="${kind}" spellcheck="false" style="position:relative;flex:1;min-width:0;width:100%;background:transparent"></span>`;
const HL_LABEL = { project: 'Project', date: 'Date', time: 'Time', repeat: 'Repeat', unknown: 'Not a project' };
/** The #word the caret sits in, if any: for suggesting projects. */
function tagAtCaret(input) {
  const upto = input.value.slice(0, input.selectionStart ?? input.value.length);
  const m = upto.match(/(?:^|\s)#([\p{L}\p{N}_-]*)$/u);
  return m ? { q: m[1], start: upto.length - m[1].length - 1 } : null;
}
function tagSuggestions(q) {
  const k = tagKey(q);
  return store.all('projects').filter((p) => p.name && p.status !== 'done' && (!k || tagKey(p.name).includes(k)))
    .sort((a, b) => (tagKey(b.name).startsWith(k) - tagKey(a.name).startsWith(k)) || (a.status === 'active' ? -1 : 1)).slice(0, 6);
}
function smartParse(input) {
  const text = input.value;
  return input.dataset.smart === 'progress' ? parseProgressLine(text) : parseTask(text);
}
/**
 * A progress line takes a #project and a check-in repeat ("every week", "every monday"), but no dates or times:
 * its numbers are readings, and "3/10" must not become 3 October. `rest` is the text without those parts.
 */
function parseProgressLine(text) {
  const full = parseTask(text);
  const hits = full.hits.filter((h) => ['project', 'unknown', 'repeat'].includes(h[2]));
  let rest = text;
  for (const [a, b, kind] of [...hits].reverse()) if (kind !== 'unknown') rest = rest.slice(0, a) + ' ' + rest.slice(b);
  const rep = hits.find((h) => h[2] === 'repeat'), wd = rep && text.slice(rep[0], rep[1]).match(new RegExp(`(${DAY_RE})\\s*$`, 'i'));
  return { project: full.project, unknownTag: full.unknownTag, repeat: full.repeat, repeatMonths: full.repeatMonths, weekday: wd ? DAY_WORDS[wd[1].toLowerCase()] : null,
    rest: rest.replace(/\s+/g, ' ').trim(), hits };
}
/** When a progress task's next check-in falls: "every monday" → Monday; otherwise the interval after the last reading, or today. */
function progressDue(pl, lastDay) {
  if (!pl.repeat) return null;
  const t = todayStr();
  if (pl.weekday != null) { const d = nextWeekday(pl.weekday); return d === t && lastDay === t ? addDays(t, 7) : d; }
  return lastDay ? nextDue(pl, lastDay) : t;
}
function updateSmart(input) {
  const wrap = input.closest('.hl-wrap'), hl = wrap && $('.hl', wrap);
  if (!hl) return;
  const p = smartParse(input), text = input.value;
  // Mirror the input's text with the recognised parts marked; the mirror sits under the (transparent-backed) input.
  const cs = getComputedStyle(input);
  hl.style.font = cs.font; hl.style.padding = cs.padding; hl.style.letterSpacing = cs.letterSpacing;
  let html = '', at = 0;
  for (const [a, b, kind] of p.hits || []) {
    if (a < at) continue;
    html += esc(text.slice(at, a)) + `<mark class="hl-${kind}">${esc(text.slice(a, b))}</mark>`;
    at = b;
  }
  hl.innerHTML = html + esc(text.slice(at)) + ' ';
  hl.scrollLeft = input.scrollLeft;
  // What it understood, as chips under the input; while typing a #tag, project suggestions instead.
  const box = input.closest('form')?.querySelector('.parse-preview');
  if (!box) return;
  const tag = document.activeElement === input && tagAtCaret(input);
  const sugg = tag ? tagSuggestions(tag.q) : [];
  if (tag && sugg.length) {
    box.innerHTML = `<span class="pp-label">Project</span>` + sugg.map((x, i) =>
      `<button type="button" class="chip proj suggest ${i === 0 ? 'first' : ''}" data-tag="${esc(projectTag(x))}" style="--c:${color(x.color)}">#${esc(projectTag(x))}</button>`).join('') + `<span class="pp-key">Tab</span>`;
    box.hidden = false;
    return;
  }
  const isTask = input.dataset.smart === 'task';
  const chips = [
    p.project && `<span class="chip proj" style="--c:${color(p.project.color)}">${esc(p.project.name)}</span>`,
    isTask && p.due && `<span class="chip pp-date">${icon('calendar')}${dueInfo(p.due).label}${p.due > addDays(todayStr(), 6) || p.due < todayStr() ? '' : ` · ${fmt(p.due, { day: 'numeric', month: 'short' })}`}</span>`,
    isTask && p.time && `<span class="chip pp-time">${icon('bell')}${p.time}</span>`,
    p.repeat && `<span class="chip pp-repeat">${icon('repeat')}${isTask ? repeatLabel(p.repeat, p.repeatMonths) : `check in ${repeatLabel(p.repeat, p.repeatMonths)}`}</span>`,
    p.unknownTag && `<span class="chip pp-unknown">#${esc(p.unknownTag)} isn't a project</span>`,
  ].filter(Boolean);
  box.innerHTML = chips.length ? chips.join('') : '';
  box.hidden = !chips.length;
}
function acceptTag(input, tagText) {
  const t = tagAtCaret(input);
  if (!t) return;
  const end = input.selectionStart, rest = input.value.slice(end).replace(/^[\p{L}\p{N}_-]*/u, '');
  input.value = input.value.slice(0, t.start) + '#' + tagText + (rest.startsWith(' ') ? '' : ' ') + rest;
  const pos = t.start + tagText.length + 2;
  input.setSelectionRange(pos, pos);
  input.focus();
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('input', (e) => { if (e.target.dataset?.smart) updateSmart(e.target); });
['focusin', 'click', 'keyup'].forEach((ev) => document.addEventListener(ev, (e) => {
  if (e.target.dataset?.smart && !(ev === 'keyup' && e.key.length === 1)) updateSmart(e.target);
}));
document.addEventListener('focusout', (e) => { if (e.target.dataset?.smart) setTimeout(() => document.activeElement !== e.target && updateSmart(e.target), 150); });
document.addEventListener('scroll', (e) => { const hl = e.target.dataset?.smart && e.target.previousElementSibling; if (hl) hl.scrollLeft = e.target.scrollLeft; }, true);
document.addEventListener('keydown', (e) => {
  const input = e.target;
  if (!input.dataset?.smart || e.key !== 'Tab' || e.shiftKey) return;
  const first = input.closest('form')?.querySelector('.parse-preview .suggest.first');
  if (first && tagAtCaret(input)) { e.preventDefault(); acceptTag(input, first.dataset.tag); }
});
// Progress cards act as buttons: Enter or Space opens them.
document.addEventListener('keydown', (e) => {
  const card = e.target.classList?.contains('progress-card') && e.target;
  if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openTask(card.dataset.id); }
});
// pointerdown, not click: the input must keep focus (and its caret) while you pick.
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest?.('.parse-preview .suggest');
  if (!b) return;
  e.preventDefault();
  const input = b.closest('form')?.querySelector('[data-smart]');
  if (input) acceptTag(input, b.dataset.tag);
});

function capture({ project = '', due = '', kinds = ['task', 'note'], placeholder } = {}) {
  const k = kinds.includes(ui.capture) ? ui.capture : kinds[0];
  const ph = placeholder || (k === 'task' ? 'Add a task…' : k === 'book' ? 'Book title…' : k === 'recipe' ? 'Recipe name…' : k === 'progress' ? 'What are you tracking? e.g. Indexed pages 1200/5000 every week' : 'New note title…');
  const smart = k === 'task' || k === 'progress';
  return `<form class="capture" data-capture data-project="${project}" data-due="${due}" data-kind="${k}">
    ${icon('plus')}
    ${smart ? smartInput(`name="text" placeholder="${ph}" autocomplete="off" enterkeyhint="done"`, k) : `<input name="text" placeholder="${ph}" autocomplete="off" enterkeyhint="done">`}
    ${kinds.length > 1 ? `<div class="seg">${kinds.map((x) => `<button type="button" class="${x === k ? 'on' : ''}" data-action="capture-kind" data-id="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</div>` : ''}
    ${smart ? '<div class="parse-preview" aria-live="polite"></div>' : ''}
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
/** Anything with a time is an appointment: it has its own tab and its own section on Today. */
const isAppointment = (t) => !isProgress(t) && !!t.time;
/** Routines that skip days and anything planned for a later day live under Scheduled.
 *  Tasks keeps what's undated or due by today. */
const isScheduled = (t) => !isProgress(t) && !t.time && ((t.repeat || 0) > 1 || (!t.done && !!t.due && t.due > todayStr()));
/** Which tab a task lives in, for toasts and search. */
const homeOf = (t) => isProgress(t) ? 'Progress' : isAppointment(t) ? 'Appointments' : isScheduled(t) ? 'Scheduled' : 'Tasks';
/** What the Tasks tab lists (and its sidebar count): its own open tasks, plus routines and check-ins due by today. */
const onTasksList = (t) => !t.done && !isAppointment(t) && (homeOf(t) === 'Tasks' || (!!t.due && t.due <= todayStr()));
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
  const onDay = (x) => !x.done && x.due && (isToday ? x.due <= date : x.due === date);
  const focus = tasks.filter((x) => onDay(x) && !isAppointment(x)).sort(sortOpen);
  const appts = tasks.filter((x) => onDay(x) && isAppointment(x)).sort(sortOpen);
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
    ${appts.length ? `<section><h2>Appointments</h2>${apptPills(appts, isToday)}</section>` : ''}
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
  const dueNow = (x) => !!x.due && x.due <= t;
  const open = openTasks().filter((x) => match(x) && onTasksList(x)).sort(sortOpen);
  const appts = openTasks().filter((x) => match(x) && isAppointment(x)).length;
  const tracked = openTasks().filter((x) => match(x) && isProgress(x)).length;
  const scheduled = openTasks().filter((x) => match(x) && isScheduled(x) && !dueNow(x)).length;
  const done = store.all('tasks').filter((x) => x.done && match(x) && homeOf(x) === 'Tasks').sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  return `<header class="page-head"><p class="eyebrow">${open.length} open</p><h1>Tasks</h1></header>
    ${capture({ kinds: ['task'], project: f !== 'all' && f !== 'none' ? f : '' })}
    <div class="tabs">
      <button class="${f === 'all' ? 'on' : ''}" data-action="filter" data-id="all">Everything</button>
      ${projects.map((p) => `<button class="${f === p.id ? 'on' : ''}" data-action="filter" data-id="${p.id}" style="--c:${color(p.color)}"><span class="dot"></span>${esc(p.name)}</button>`).join('')}
      <button class="${f === 'none' ? 'on' : ''}" data-action="filter" data-id="none">Loose ends</button>
    </div>
    <section>
      ${open.length ? groupList(byWhen(open, t), { showProject: f === 'all' }) : '<p class="empty">All clear.</p>'}
      ${scheduled ? `<p class="subtle" style="font-size:14px;margin-top:14px"><a class="link-btn with-icon" href="#/scheduled">${icon('calendar')} ${scheduled} upcoming or repeating in Scheduled</a></p>` : ''}
      ${appts ? `<p class="subtle" style="font-size:14px;margin-top:6px"><a class="link-btn with-icon" href="#/appointments">${icon('clock')} ${appts} in Appointments</a></p>` : ''}
      ${tracked ? `<p class="subtle to-progress" style="font-size:14px;margin-top:6px"><a class="link-btn with-icon" href="#/progress">${icon('progress')} ${tracked} tracked in Progress</a></p>` : ''}
    </section>
    ${done.length ? `<section><h2>Completed <span class="spacer"></span><button class="link-btn" data-action="show-done">${ui.showDone ? 'Hide' : `Show ${done.length}`}</button></h2>
      ${ui.showDone ? taskList(done.slice(0, 50), { showProject: f === 'all' }) : ''}</section>` : ''}`;
}

// ── Progress: everything you track, as cards with the latest value, the trend and the next check-in ──
function progressCard(t) {
  const p = t.projectId && store.get('projects', t.projectId);
  const { log, last, target, unit, delta, pct } = progressInfo(t);
  const d = t.due && !t.done ? dueInfo(t.due) : null;
  const u = unit ? ` ${esc(unit)}` : '';
  return `<div class="card progress-card ${t.done ? 'done' : ''}" role="button" tabindex="0" data-action="task-menu" data-id="${t.id}" ${p ? `style="--c:${color(p.color)}"` : ''}>
    <div class="pc-head"><h3>${esc(t.title) || 'Untitled'}</h3>${p ? `<span class="chip proj">${esc(p.name)}</span>` : ''}</div>
    <div class="pc-value"><strong>${last ? fmtNum(last.v) : '–'}</strong><span>${target != null ? `of ${fmtNum(target)}` : ''}${u}</span>${pct != null ? `<span class="pc-pct">${Math.round(pct)}%</span>` : ''}</div>
    ${pct != null ? `<div class="pbar big"><span style="width:${pct}%"></span></div>` : ''}
    ${sparkline(log, 240, 40) || `<p class="pc-empty">${last ? 'Log another value to see the trend.' : 'No value yet.'}</p>`}
    <div class="pc-foot">
      ${delta ? `<span class="chip delta ${delta > 0 ? 'up' : 'down'}">${fmtDelta(delta)}</span>` : ''}
      <small>${d ? `Check in ${d.label.toLowerCase() === 'today' ? 'today' : d.label}` : last ? `Logged ${fmt(last.d, { day: 'numeric', month: 'short' })}` : ''}${t.repeat ? ` · ${repeatLabel(t.repeat, t.repeatMonths)}` : ''}</small>
      ${t.done ? '' : `<button class="icon-btn log" data-action="log-progress" data-id="${t.id}" aria-label="Log a value" title="Log a value">${icon('plus')}</button>`}
    </div>
  </div>`;
}
function progressView() {
  const all = store.all('tasks').filter(isProgress);
  const open = all.filter((t) => !t.done).sort(sortProgress);
  const finished = all.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const due = open.filter((t) => t.due && t.due <= todayStr()).length;
  return `<header class="page-head"><p class="eyebrow">${open.length} tracked${due ? ` · ${due} to check in` : ''}</p><h1>Progress</h1></header>
    ${capture({ kinds: ['progress'] })}
    <section>${open.length ? `<div class="grid progress-grid">${open.map(progressCard).join('')}</div>`
      : '<p class="empty">Track a number over time: followers, pages written, kilometres run. Type a name and a first value above.</p>'}</section>
    ${finished.length ? `<section><h2>Finished <span class="spacer"></span><button class="link-btn" data-action="show-done">${ui.showDone ? 'Hide' : `Show ${finished.length}`}</button></h2>
      ${ui.showDone ? `<div class="grid progress-grid">${finished.map(progressCard).join('')}</div>` : ''}</section>` : ''}`;
}

function scheduledView() {
  const t = todayStr();
  const open = openTasks().filter(isScheduled).sort(sortOpen);
  const planned = open.filter(isPlanned);
  const routines = open.filter((x) => x.repeat).sort((a, b) => a.repeat - b.repeat || sortOpen(a, b));
  return `<header class="page-head"><p class="eyebrow">${planned.length ? `${planned.length} planned · ` : ''}${routines.length} repeating</p><h1>Scheduled</h1></header>
    ${capture({ kinds: ['task'], placeholder: 'Water the plants every 3 days…' })}
    ${planned.length ? `<section>
      <h2>Planned</h2>
      ${groupList(byWhen(planned, t))}
    </section>` : ''}
    <section>
      <h2>Repeating</h2>
      ${routines.length ? taskList(routines) : '<p class="empty">No routines yet. Try “water the plants every 3 days”.</p>'}
    </section>`;
}

/** Today's appointments as one quiet line of time pills: past ones fade, the next one is marked. Tap for details. */
function apptPills(ts, isToday) {
  const t = todayStr(), now = new Date();
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const past = (x) => x.due < t || (isToday && x.due === t && x.time < hm);
  const next = isToday ? ts.find((x) => !past(x)) : null;
  return `<div class="appt-pills">${ts.map((x) => `<button class="appt-pill${x.due < t ? ' missed' : past(x) ? ' past' : ''}${x === next ? ' next' : ''}" data-action="task-menu" data-id="${x.id}"${x.due < t ? ` title="${esc(dueInfo(x.due).label)}"` : ''}>
    <b>${esc(x.time)}</b><span>${esc(x.title)}</span></button>`).join('')}</div>`;
}

/** One appointment on the agenda: the time leads, a bar in the project's colour, then the title. */
function apptRow(t) {
  const p = t.projectId && store.get('projects', t.projectId);
  const done = t.done || ui.completing.has(t.id);
  return `<li class="task appt${done ? ' done' : ''}" style="--c:${p ? color(p.color) : 'var(--line)'}">
    <span class="appt-time">${esc(t.time)}</span>
    <span class="appt-bar"></span>
    <span class="appt-body">
      <input class="task-title" value="${esc(t.title)}" data-bind="tasks:${t.id}:title" aria-label="Appointment">
      <span class="task-meta">${projChip(p)}${t.repeat && !t.done ? `<span class="chip" title="Repeats ${repeatLabel(t.repeat, t.repeatMonths)}">${icon('repeat')}${repeatShort(t)}</span>` : ''}${t.notes ? `<span class="chip" title="Has notes">${icon('pen')}</span>` : ''}</span>
    </span>
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="Mark as done">${icon('check')}</button>
    <button class="icon-btn more" data-action="task-menu" data-id="${t.id}" aria-label="Details">${icon('more')}</button>
  </li>`;
}

/** A 7-day strip: weekday, date, one dot per appointment (up to three). Tapping a day jumps to it below. */
function weekStrip(open, t) {
  return `<div class="week-strip">${Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t, i), n = open.filter((x) => x.due === d).length;
    return `<button class="ws-day${i === 0 ? ' today' : ''}${n ? ' has' : ''}" data-action="appt-day" data-id="${d}" ${n ? '' : 'disabled'}>
      <span class="ws-wd">${fmt(d, { weekday: 'short' })}</span><span class="ws-n">${asDate(d).getDate()}</span>
      <span class="ws-dots">${'<i></i>'.repeat(Math.min(n, 3))}</span></button>`;
  }).join('')}</div>`;
}

function appointmentsView() {
  const t = todayStr();
  const open = openTasks().filter(isAppointment).sort(sortOpen);
  const today = open.filter((x) => x.due === t).length;
  const done = store.all('tasks').filter((x) => x.done && isAppointment(x)).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const overdue = open.filter((x) => x.due && x.due < t), undated = open.filter((x) => !x.due);
  const days = [...new Set(open.filter((x) => x.due >= t).map((x) => x.due))];
  const now = new Date(), nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const dayLabel = (d) => d === t ? 'Today' : d === addDays(t, 1) ? 'Tomorrow' : fmt(d, { weekday: 'long', day: 'numeric', month: 'short' });
  const dayBlock = (d) => {
    const ts = open.filter((x) => x.due === d);
    let rows = ts.map(apptRow);
    if (d === t) { const i = ts.findIndex((x) => x.time > nowHM); rows.splice(i < 0 ? rows.length : i, 0, `<li class="appt-now" aria-label="Now"><span>${nowHM}</span></li>`); }
    return `<div class="appt-day" id="appt-${d}"><div class="group-label">${dayLabel(d)}${d > addDays(t, 1) ? '' : ` <span class="subtle">· ${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}</span>`}</div><ul class="tasks agenda">${rows.join('')}</ul></div>`;
  };
  return `<header class="page-head"><p class="eyebrow">${today ? `${today} today · ` : ''}${open.length} upcoming</p><h1>Appointments</h1></header>
    ${capture({ kinds: ['task'], placeholder: 'Dentist tomorrow at 14:30…' })}
    ${weekStrip(open, t)}
    <section>
      ${overdue.length ? `<div class="appt-day"><div class="group-label warn">Missed</div><ul class="tasks agenda">${overdue.map((x) => apptRow(x).replace('<span class="appt-time">', `<span class="appt-time" title="${esc(dueInfo(x.due).label)}">`)).join('')}</ul></div>` : ''}
      ${open.length ? days.map(dayBlock).join('') : '<p class="empty">Nothing booked. Anything with a time lands here: “call mum fri 18:00”.</p>'}
      ${undated.length ? `<div class="appt-day"><div class="group-label">Any day</div><ul class="tasks agenda">${undated.map(apptRow).join('')}</ul></div>` : ''}
    </section>
    ${done.length ? `<section><h2>Past <span class="spacer"></span><button class="link-btn" data-action="show-done">${ui.showDone ? 'Hide' : `Show ${done.length}`}</button></h2>
      ${ui.showDone ? `<ul class="tasks agenda">${done.slice(0, 50).map(apptRow).join('')}</ul>` : ''}</section>` : ''}`;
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
  const open = ts.filter((t) => !t.done && homeOf(t) === 'Tasks').sort(sortOpen);
  const prog = ts.filter((t) => !t.done && isProgress(t)).sort(sortProgress);
  const done = ts.filter((t) => t.done && !isScheduled(t) && !isAppointment(t)).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const sched = ts.filter((t) => !t.done && (isScheduled(t) || isAppointment(t))).sort(sortOpen);
  // Only what's due today (or overdue) by default; the rest waits behind a toggle.
  const later = sched.filter((t) => t.due && t.due > todayStr());
  const shown = ui.showLater ? sched : sched.filter((t) => !later.includes(t));
  const planned = shown.filter(isPlanned), appts = shown.filter((t) => t.time), routines = shown.filter((t) => t.repeat && !t.time);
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
    today: () => dayView(todayStr()), day: () => dayView(arg || todayStr()), tasks: tasksView, progress: progressView, scheduled: scheduledView, appointments: appointmentsView,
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
  // The phone tab bar has no Progress tab; you reach it from Tasks, so Tasks stays lit.
  if (navKey === 'progress') $('.tabbar [data-nav="tasks"]')?.classList.add('active');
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
  $('#openCount').textContent = open.filter(onTasksList).length || '';
  const ac = $('#apptCount');
  if (ac) ac.textContent = open.filter((t) => isAppointment(t) && t.due === todayStr()).length || '';
  // Progress shows how many check-ins are due, not how many things you track.
  const pc = $('#progressCount');
  if (pc) pc.textContent = open.filter((t) => isProgress(t) && t.due && t.due <= todayStr()).length || '';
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

async function copyText(text) {
  // In the iOS/Mac app, copy natively: the web clipboard API there can "succeed" without reaching the system clipboard.
  const native = window.webkit?.messageHandlers?.copyText;
  if (native) { native.postMessage(text); return true; }
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const ta = Object.assign(document.createElement('textarea'), { value: text });
  ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  document.body.appendChild(ta); ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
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
    ${smartInput(`class="sheet-title" value="${esc(t.title)}" data-bind="tasks:${id}:title" ${prog ? '' : 'autofocus'}`, prog ? 'progress' : 'task')}
    <p class="parse-preview" aria-live="polite"></p>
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
      <span class="repeat-input">every <input type="number" min="1" max="365" inputmode="numeric" value="${t.repeatMonths || t.repeat || ''}" placeholder="–" data-bind="tasks:${id}:repeat">
        <select data-repeat-unit="${id}" aria-label="Repeat unit"><option value="days">days</option><option value="months" ${t.repeatMonths ? 'selected' : ''}>months</option></select></span>
      <span class="hint">${prog ? 'Optional. Each time you log a value, it comes back on Today that many days later.' : 'Leave empty for a one-off. When you tick it off, the next one appears that much later. Monthly repeats keep their day of the month.'}</span>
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
/** Log what's typed in the sheet's value field. With { closing }, the sheet is about to close, so it isn't redrawn. Returns false when the value isn't a number. */
function addReading(id, { closing = false } = {}) {
  const t = store.get('tasks', id), input = $('.pp-input', taskDlg);
  if (!t || !input) return true;
  const raw = input.value.trim();
  const n = parseNum(raw);
  if (n == null) { input.focus(); toast('Type a number, like 1200 or +50'); return false; }
  const last = progressInfo(t).last;
  const value = /^[+-]/.test(raw) && last ? last.v + n : n;
  const date = $('.pp-date', taskDlg)?.value || todayStr();
  store.logProgress(id, value, date);
  const after = store.get('tasks', id);
  if (closing) toast(`Logged ${fmtNum(value)}${after.progress?.unit ? ' ' + after.progress.unit : ''}${after.repeat && after.due ? ` · next check-in ${dueInfo(after.due).label}` : ''}`);
  else {
    openTask(id);
    $('.pp-input', taskDlg)?.focus();
    if (after.repeat && after.due) toast(`Logged · next check-in ${dueInfo(after.due).label}`);
  }
  return true;
}
taskDlg.addEventListener('close', render);
taskDlg.addEventListener('click', (e) => { if (e.target === taskDlg) taskDlg.close(); });

const actions = {
  toggle(id, btn) {
    const t = store.get('tasks', id);
    if (!t || ui.completing.has(id)) return;
    const row = btn?.closest('li.task');
    // Ticking off a row in a list: celebrate, fold the row away, then commit (which removes it from the list).
    if (!t.done && row && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ui.completing.add(id);
      row.classList.add('done', 'completing');
      navigator.vibrate?.(12);
      setTimeout(() => {
        row.style.height = row.offsetHeight + 'px';
        row.offsetHeight; // commit the start height before collapsing
        row.classList.add('collapsing');
      }, 420);
      setTimeout(() => { ui.completing.delete(id); if (store.get('tasks', id)?.done === false) actions.toggle(id); }, 700);
      return;
    }
    const wasDone = t.done;
    store.toggleTask(id);
    const next = !wasDone && t.nextId && store.get('tasks', t.nextId);
    if (next) toast(`Next one: ${dueInfo(next.due).label}`);
    if (taskDlg.open && $('[data-task]', taskDlg)?.dataset.task === id) openTask(id);
  },
  'task-menu': openTask,
  'appt-day'(d) { document.getElementById(`appt-${d}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'log-progress'(id) { openTask(id); $('.pp-input', taskDlg)?.focus(); },
  'add-reading': addReading,
  'del-reading'(arg) { const [id, d] = arg.split(':'); store.removeReading(id, d); openTask(id); },
  async 'copy-task'(id, btn) {
    const t = store.get('tasks', id);
    if (!t) return;
    const title = isProgress(t) && progressInfo(t).last ? `${t.title}: ${fmtNum(progressInfo(t).last.v)}${t.progress.unit ? ' ' + t.progress.unit : ''}` : t.title;
    const text = t.notes ? `${title}\n\n${t.notes}` : title;
    if (!(await copyText(text))) return toast('Could not copy');
    btn.innerHTML = icon('check');
    setTimeout(() => { btn.innerHTML = icon('copy'); }, 1200);
  },
  'del-task'(id) { store.remove('tasks', id); taskDlg.close(); },
  'capture-kind'(k, btn) {
    // Switching Task ↔ Progress (or Note…) keeps what you typed, so you can decide after writing it.
    const text = btn?.closest('[data-capture]')?.text?.value || '';
    ui.capture = k; render();
    const input = $('[data-capture] input');
    if (!input) return;
    input.value = text;
    input.focus();
    input.setSelectionRange(text.length, text.length);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },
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

/** The sheet's "every [n] [days|months]" field → repeat, repeatMonths and, where needed, a due date. */
function repeatChanges(id, form) {
  const n = parseInt(form?.querySelector(`[data-bind="tasks:${id}:repeat"]`)?.value, 10);
  const months = form?.querySelector('[data-repeat-unit]')?.value === 'months';
  const changes = months
    ? { repeatMonths: n > 0 ? Math.min(n, 24) : null, repeat: n > 0 ? Math.min(Math.min(n, 24) * 30, 365) : null }
    : { repeatMonths: null, repeat: n > 0 ? Math.min(n, 365) : null };
  // A repeating task needs a start date; default to today. A progress task's next check-in counts from its last value.
  const rec = store.get('tasks', id), last = isProgress(rec) && progressInfo(rec).last;
  if (changes.repeat && (last || !rec?.due)) {
    changes.due = last ? nextDue(changes, last.d) : todayStr();
    const dateInput = form?.querySelector('input[data-bind$=":due"]');
    if (dateInput) dateInput.value = changes.due;
  }
  return changes;
}
document.addEventListener('change', (e) => {
  const id = e.target.dataset?.repeatUnit;
  if (id) store.patch('tasks', id, repeatChanges(id, e.target.closest('form')));
});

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
  if (field === 'repeat') changes = repeatChanges(id, el.closest('form'));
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
  const text = e.clipboardData?.getData('text') || '';
  const isRecipe = text.trim().includes('\n') || /^https?:\/\/\S+$/.test(text.trim());
  // Pasting into the empty "Paste a recipe" sheet saves and opens it straight away; no extra Add click.
  const sheet = e.target.closest?.('[data-recipe-paste]');
  if (sheet) {
    if (!isRecipe || sheet.text.value.trim()) return;
    e.preventDefault(); taskDlg.close(); addRecipe(text); return;
  }
  const f = e.target.closest?.('[data-capture]');
  if (!f || f.dataset.kind !== 'recipe' || !isRecipe) return;
  e.preventDefault();
  addRecipe(text, f.dataset.project || null);
});

/** Renaming a task reads the new title too: "#home friday 9am" moves it, plans it and strips those words. */
document.addEventListener('change', (e) => {
  const el = e.target, b = el.dataset?.bind || '';
  const [coll, id, field] = b.split(':');
  if (coll !== 'tasks' || field !== 'title') return;
  const rec = store.get('tasks', id);
  if (!rec) return;
  const prog = isProgress(rec);
  const p = prog ? parseProgressLine(el.value) : parseTask(el.value);
  const due = prog ? progressDue(p, progressInfo(rec).last?.d) : p.due, time = !prog && p.time, repeat = p.repeat;
  if (!p.project && !due && !time && !repeat) { if (p.unknownTag) toast(`No project called #${p.unknownTag}`); return; }
  const title = prog ? p.rest || rec.title : p.title;
  const changes = { title };
  if (p.project) changes.projectId = p.project.id;
  if (due) changes.due = due;
  if (time) { changes.time = time; if (rec.remind == null) changes.remind = DEFAULT_REMIND; }
  if (repeat) { changes.repeat = repeat; changes.repeatMonths = p.repeatMonths || null; }
  if ((time || repeat) && !due && !rec.due) changes.due = todayStr();
  el.value = title;
  updateSmart(el);
  // In the open sheet, bring the fields up to date in place (re-rendering would swallow a click on Done).
  const form = el.closest('[data-task]');
  if (form) for (const [k, v] of Object.entries(changes)) {
    const f = form.querySelector(`[data-bind="tasks:${id}:${k}"]`);
    if (f && f !== el) f.value = v ?? '';
  }
  store.patch('tasks', id, changes);
  const bits = [p.project && `moved to ${p.project.name}`, (due || changes.due) && `${prog ? 'next check-in' : 'planned for'} ${dueInfo(changes.due || rec.due).label}`, time && `at ${time}`, repeat && (prog ? `then ${repeatLabel(repeat, p.repeatMonths)}` : `repeats ${repeatLabel(repeat, p.repeatMonths)}`)].filter(Boolean);
  toast(bits.join(', ').replace(/^./, (c) => c.toUpperCase()));
});

/** Add a task from a line of text ("call mum tomorrow 18:00", "water plants every 3 days") and say where it went. */
function addTask(text, { project = '', due = '', quiet = false } = {}) {
  const p = parseTask(text);
  const when = p.due || due || (p.repeat || p.time ? todayStr() : null);
  const projectId = p.project?.id || project || null;
  store.add('tasks', { title: p.title, done: false, projectId, due: when, time: p.time, remind: p.time ? DEFAULT_REMIND : null, notes: '', repeat: p.repeat, repeatMonths: p.repeatMonths });
  const elsewhere = p.project && p.project.id !== project ? ` — in ${p.project.name}` : '';
  const noTag = p.unknownTag ? ` (no project called #${p.unknownTag})` : '';
  const bits = [p.time && `${dueInfo(when).label} at ${p.time}, reminder 15 min before`, p.repeat && `repeats ${repeatLabel(p.repeat, p.repeatMonths)}${p.due && !p.time ? `, from ${dueInfo(p.due).label}` : ''}`].filter(Boolean);
  if (bits.length) toast(bits.join(' · ').replace(/^./, (c) => c.toUpperCase()) + (elsewhere || (route().view === 'tasks' && homeOf({ ...p, due: when }) !== 'Tasks' ? ` — in ${homeOf({ ...p, due: when })}` : '')) + noTag);
  else if (p.due && p.due !== due) toast(`Planned for ${dueInfo(p.due).label}` + (elsewhere || (route().view === 'tasks' && homeOf({ due: p.due }) !== 'Tasks' ? ` — in ${homeOf({ due: p.due })}` : '')) + noTag);
  else if (elsewhere) toast(`Added to ${p.project.name}` + (when ? ` for ${dueInfo(when).label}` : ''));
  else if (noTag) toast(`Added${noTag}`);
  else if (!quiet) toast(when ? `Added for ${dueInfo(when).label}` : 'Added to Tasks');
}

/** Sidebar "Add task": a quick sheet from anywhere; on a project page the task goes to that project. */
function openQuickTask() {
  const { view, arg } = route();
  const here = view === 'project' ? store.get('projects', arg) : null;
  const projects = store.all('projects').filter((p) => p.status === 'active' || p.id === here?.id);
  taskDlg.innerHTML = `<form class="sheet quick-task" data-quick-task>
    ${smartInput('class="sheet-title" name="text" placeholder="Add a task…" autocomplete="off" enterkeyhint="done"')}
    <p class="hint">Try “#${esc(projectTag(projects[0] || { name: 'project' }))}”, “next fri 3pm”, “in 2 weeks”, “24 dec” or “every monday”.</p>
    <p class="parse-preview" aria-live="polite"></p>
    <div class="row">
      <label>Project<select name="project"><option value="">— None</option>${projects.map((p) => `<option value="${p.id}" ${here?.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    </div>
    <div class="sheet-actions"><button type="button" class="btn" data-action="close-sheet">Cancel</button><button class="btn primary">Add task</button></div>
  </form>`;
  taskDlg.showModal();
  $('input', taskDlg).focus();
}

document.addEventListener('submit', (e) => {
  // Done on a progress sheet logs a value you typed but didn't log yet, instead of dropping it.
  const ts = e.target.closest('form[data-task]'), pending = ts && $('.pp-input', ts)?.value.trim();
  if (pending) { if (!addReading(ts.dataset.task, { closing: true })) e.preventDefault(); return; }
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
      ...(kind === 'recipe' ? { body: RECIPE_TEMPLATE, pantrySplit: true, serves: '', cookTime: '', source: '' } : {}) });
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
    r.push(['#', t.done ? 'check' : 'tasks', t.title, (t.done ? 'Done' + when : isProgress(t) ? `Progress · ${fmtNum(progressInfo(t).last?.v)}` : homeOf(t) === 'Tasks' ? 'Task' : homeOf(t)) + where, t.id]);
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
// Recipes saved before the pantry split: move salt, oil, spices… into their own section once.
store.all('notes').filter((n) => n.kind === 'recipe' && !n.pantrySplit).forEach((n) => {
  const body = splitPantry(n.body);
  if (body !== n.body) store.patch('notes', n.id, { body, pantrySplit: true }, true);
});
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
