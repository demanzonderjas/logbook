// ─────────────────────────────────────────────────────────────
// Turn appointments (tasks with a date and a time) into an iCalendar
// file. Pure: no I/O, so it can be tested on its own.
// (Files starting with "_" are not routes on Vercel.)
// ─────────────────────────────────────────────────────────────

export const DEFAULT_MINUTES = 60;   // appointments only have a start time
export const KEEP_DONE_DAYS = 90;    // ticked-off appointments stay visible this long

const pad = (n) => String(n).padStart(2, '0');

// "2026-12-15", "14:30" + minutes → "20261215T153000" (local wall time; crosses midnight correctly)
function local(date, time, plusMinutes = 0) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, hh, mm + plusMinutes));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`;
}

const utcStamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const text = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines longer than 75 bytes are folded (RFC 5545 §3.1), without splitting a character.
function fold(line) {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s) => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);

function rrule(t) {
  if (t.done) return null;   // the next round is its own task
  if (t.repeatMonths > 0) return `FREQ=MONTHLY;INTERVAL=${Math.round(t.repeatMonths)}`;
  if (t.repeat > 0) {
    const n = Math.round(t.repeat);
    return n % 7 === 0 ? `FREQ=WEEKLY;INTERVAL=${n / 7}` : `FREQ=DAILY;INTERVAL=${n}`;
  }
  return null;
}

/**
 * @param {object[]} tasks     task records (the `data` of coll 'tasks')
 * @param {object[]} projects  project records, for the project name
 * @param {string} tz          IANA time zone the times are in
 * @param {number} now         ms, for the done-cutoff and DTSTAMP fallback
 */
export function buildCalendar(tasks, projects, tz, now = Date.now()) {
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const cutoff = new Date(now - KEEP_DONE_DAYS * 864e5).toISOString().slice(0, 10);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Logbook//Appointments//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Logbook',
    `X-WR-TIMEZONE:${tz}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];

  for (const t of tasks) {
    if (!t || t.progress || !isDate(t.due) || !isTime(t.time)) continue;
    if (t.done && t.due < cutoff) continue;
    const project = t.projectId && projectName.get(t.projectId);
    const desc = [project && `Project: ${project}`, t.notes].filter(Boolean).join('\n\n');
    const rule = rrule(t);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${t.id}@logbook.puzzel.org`,
      `DTSTAMP:${utcStamp(t.updated || now)}`,
      `LAST-MODIFIED:${utcStamp(t.updated || now)}`,
      `DTSTART;TZID=${tz}:${local(t.due, t.time)}`,
      `DTEND;TZID=${tz}:${local(t.due, t.time, DEFAULT_MINUTES)}`,
      `SUMMARY:${text(t.done ? `✓ ${t.title}` : t.title)}`,
      ...(desc ? [`DESCRIPTION:${text(desc)}`] : []),
      ...(project ? [`CATEGORIES:${text(project)}`] : []),
      ...(rule ? [`RRULE:${rule}`] : []),
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
