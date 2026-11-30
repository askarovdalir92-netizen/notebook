// Чистая логика без интерфейса: даты, повторы, разбор фраз, календари ICS, выгрузка в Excel.
// Используется приложением и сервером Telegram-бота.
import { zipSync, strToU8 } from 'fflate';

export const pad = n => String(n).padStart(2, '0');
export const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
export const toMin = t => (t ? (+t.slice(0, 2)) * 60 + (+t.slice(3, 5)) : null);
export const fromMin = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
export const monday = d => addDays(d, -((d.getDay() + 6) % 7));
export const httpsUrl = s => { const m = String(s || '').match(/https:\/\/[^\s<>"']+/); return m ? m[0] : null; };
export const MG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/* ---------- повторы ---------- */
export const isRec = it => !!(it.repeat && it.repeat.freq && it.repeat.freq !== 'none');
export function occursOn(it, k) {
  if (!it.date) return false; if (!isRec(it)) return it.date === k;
  if (k < it.date) return false; const r = it.repeat; if (r.until && k > r.until) return false; if ((it.exdates || []).includes(k)) return false;
  const d = fromKey(k), s = fromKey(it.date);
  if (r.freq === 'daily') return true; if (r.freq === 'weekdays') { const w = d.getDay(); return w > 0 && w < 6; }
  if (r.freq === 'weekly') return d.getDay() === s.getDay(); if (r.freq === 'monthly') return d.getDate() === s.getDate(); return false;
}
export const occDone = (it, k) => (isRec(it) ? (it.doneDates || []).includes(k) : !!it.done);
/** Привычка запланирована на этот день недели? days — номера getDay(), пусто = каждый день. */
export const habitOn = (h, d) => !h.days || !h.days.length || h.days.includes(d.getDay());
export function habitStreak(h, today = new Date()) {
  const log = new Set(h.log || []); let d = addDays(today, 0), n = 0, guard = 0;
  if (!log.has(key(d))) d = addDays(d, -1);
  while (guard++ < 800) { if (habitOn(h, d)) { if (log.has(key(d))) n++; else break; } d = addDays(d, -1); if (h.created && d.getTime() < h.created - 864e5) break; }
  return n;
}

/* ---------- разбор фразы ---------- */
const MRX = { 'янв': 0, 'фев': 1, 'мар': 2, 'апр': 3, 'мая': 4, 'май': 4, 'июн': 5, 'июл': 6, 'авг': 7, 'сен': 8, 'окт': 9, 'ноя': 10, 'дек': 11 };
export function parseLocal(text, n = new Date()) {
  let s = ' ' + text + ' '; const r = { type: 'task', priority: 'normal', tags: [], date: null, start: null, end: null, remind: null, comment: '', people: [], place: '', repeat: null };
  s = s.replace(/#([\p{L}\d_-]+)/gu, (_, t) => { r.tags.push(t.toLowerCase()); return ' '; });
  s = s.replace(/\s(?:тег|теги|тегом|тегами)\s+([^,.;!?]+)/giu, (_, t) => { r.tags.push(...t.trim().toLowerCase().split(/\s+/)); return ' '; }); r.tags = [...new Set(r.tags)];
  const u = httpsUrl(s); if (u) { r.place = u; s = s.replace(u, ' '); }
  if (/срочн/i.test(s)) { r.priority = 'urgent'; s = s.replace(/\s(очень\s)?срочн\S*/gi, ' '); } else if (/важн/i.test(s)) { r.priority = 'high'; s = s.replace(/\s(очень\s)?важн\S*/gi, ' '); }
  const rp = [[/\s(каждый день|ежедневно)/i, 'daily'], [/\s(по будням|каждый будний день)/i, 'weekdays'], [/\s(каждую неделю|еженедельно)/i, 'weekly'], [/\s(каждый месяц|ежемесячно)/i, 'monthly']];
  for (const [rx, f] of rp) { const m = s.match(rx); if (m) { r.repeat = { freq: f, until: null }; s = s.replace(m[0], ' '); break; } }
  const rm = s.match(/напомн\S*\s+за\s+(\d+)?\s*(мин\S*|час\S*|полчаса|дн\S*|день|сутки)/i);
  if (rm) { const k = +(rm[1] || 1); r.remind = /полчаса/i.test(rm[2]) ? 30 : /час/i.test(rm[2]) ? k * 60 : /д|сут/i.test(rm[2]) ? k * 1440 : k; s = s.replace(rm[0], ' '); }
  let m;
  if (m = s.match(/\sпослезавтра/i)) { r.date = key(addDays(n, 2)); s = s.replace(m[0], ' '); }
  else if (m = s.match(/\sзавтра/i)) { r.date = key(addDays(n, 1)); s = s.replace(m[0], ' '); }
  else if (m = s.match(/\sсегодня/i)) { r.date = key(n); s = s.replace(m[0], ' '); }
  else if (m = s.match(/\s(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=[\s,;!?])/)) { let y = m[3] ? +m[3] : n.getFullYear(); if (y < 100) y += 2000; r.date = key(new Date(y, +m[2] - 1, +m[1])); s = s.replace(m[0], ' '); }
  else if (m = s.match(/\s(\d{1,2})\s+(янв|фев|мар|апр|мая|май|июн|июл|авг|сен|окт|ноя|дек)\S*/i)) { const d = new Date(n.getFullYear(), MRX[m[2].toLowerCase()], +m[1]); if (key(d) < key(n)) d.setFullYear(d.getFullYear() + 1); r.date = key(d); s = s.replace(m[0], ' '); }
  else if (m = s.match(/\s(?:в|во|по)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\S*/i)) {
    const map = { 'понедельник': 1, 'вторник': 2, 'среду': 3, 'четверг': 4, 'пятницу': 5, 'субботу': 6, 'воскресенье': 0 };
    const diff = (map[m[1].toLowerCase()] - n.getDay() + 7) % 7 || 7; r.date = key(addDays(n, diff));
    if (/^\s*по/i.test(m[0]) && !r.repeat) r.repeat = { freq: 'weekly', until: null }; s = s.replace(m[0], ' ');
  }
  else if (m = s.match(/\s(?:до|к|ко)\s+(понедельник|вторник|сред|четверг|пятниц|суббот|воскресень)\S*/i)) {
    const map = { 'понедельник': 1, 'вторник': 2, 'сред': 3, 'четверг': 4, 'пятниц': 5, 'суббот': 6, 'воскресень': 0 };
    const diff = (map[m[1].toLowerCase()] - n.getDay() + 7) % 7 || 7; r.date = key(addDays(n, diff)); s = s.replace(m[0], ' ');
  }
  const T = '(\\d{1,2})(?:[:.](\\d{2}))?';
  if (m = s.match(new RegExp('\\s(?:с\\s+)?' + T + '\\s*(?:-|–|—|до)\\s*' + T + '(?=[\\s,.;!?])', 'i'))) {
    const a = +m[1] * 60 + (+m[2] || 0), b = +m[3] * 60 + (+m[4] || 0);
    if (a < 1440 && b < 1440 && (m[2] || m[4] || /с\s/i.test(m[0]))) { r.start = fromMin(a); r.end = fromMin(b); s = s.replace(m[0], ' '); }
  }
  if (!r.start && (m = s.match(new RegExp('\\s(?:в|на)\\s+' + T + '(?=[\\s,.;!?])', 'i')) || s.match(/\s(\d{1,2})[:](\d{2})(?=[\s,.;!?])/))) {
    const a = +m[1] * 60 + (+m[2] || 0); if (a < 1440) { r.start = fromMin(a); s = s.replace(m[0], ' '); }
  }
  if (/встреч|созвон|звонок|совещан|переговор|планёрк|планерк|zoom|зум/i.test(text)) r.type = 'meeting';
  if (r.start && !r.end && r.type === 'meeting') r.end = fromMin(Math.min(toMin(r.start) + 60, 1439));
  if ((r.start || r.repeat) && !r.date) r.date = key(n);
  if (r.type === 'meeting' && r.start && r.remind == null) r.remind = 15;
  const t = s.replace(/\s+/g, ' ').trim().replace(/^[,.\-–\s]+|[,.\-–\s]+$/g, '');
  r.title = t ? t[0].toUpperCase() + t.slice(1) : text.trim();
  return r;
}

/** Действия из итогов встречи: предложения со словами «нужно», «подготовить», «договорились»… */
const ACTION_RX = /(нужно|надо|необходимо|должн|сделать|подготов|отправ|позвон|напис|согласов|договорил|провер|созвон|встрет|подпис|выстав|скин|присл|пришл|обнов|запуст)/i;
export function extractActions(text, n = new Date()) {
  return String(text || '').split(/(?<=[.!?;])\s+|\n+/).map(x => x.trim().replace(/^[-–•*\d.)\s]+/, '')).filter(x => x.length > 4 && ACTION_RX.test(x)).slice(0, 15)
    .map(x => { const p = parseLocal(x, n); return { title: p.title.replace(/^(нужно|надо|необходимо|договорились)\s*,?\s*/i, '').replace(/^./, c => c.toUpperCase()).slice(0, 200), date: p.date, start: p.start, priority: p.priority }; });
}

/* ---------- часовые пояса ---------- */
function tzOffsetMin(ms, tz) {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms) / 60000;
  } catch (e) { return null; }
}
/** Время на часах в поясе tz → момент времени (мс). */
export function zonedToUtc(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo, d, h, mi);
  const o1 = tzOffsetMin(guess, tz); if (o1 == null) return new Date(y, mo, d, h, mi).getTime();
  const t1 = guess - o1 * 60000; const o2 = tzOffsetMin(t1, tz);
  return o2 === o1 ? t1 : guess - o2 * 60000;
}

/* ---------- календари ICS (Google, Outlook, Яндекс) ---------- */
const WDK = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
function unesc(v) { return String(v || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim(); }
function parseDT(v, params) {
  // → { allDay, y, mo, d, h, mi, utc, tz }
  const m = String(v).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
  const allDay = /VALUE=DATE(?!-)/i.test(params || '') || !m[4];
  const tz = ((params || '').match(/TZID=([^;:]+)/i) || [])[1];
  return { allDay, y: +m[1], mo: +m[2] - 1, d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), utc: !!m[7], tz: tz ? tz.replace(/^"|"$/g, '') : null };
}
function dtToMs(t) {
  if (t.allDay) return new Date(t.y, t.mo, t.d).getTime();
  if (t.utc) return Date.UTC(t.y, t.mo, t.d, t.h, t.mi);
  if (t.tz) return zonedToUtc(t.y, t.mo, t.d, t.h, t.mi, t.tz);
  return new Date(t.y, t.mo, t.d, t.h, t.mi).getTime();
}
function durMs(v) { const m = String(v || '').match(/P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/); if (!m) return 0; return ((+m[1] || 0) * 7 * 1440 + (+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0)) * 60000 + (+m[5] || 0) * 1000; }

export function parseICS(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const evs = []; let cur = null;
  for (const ln of lines) {
    if (ln === 'BEGIN:VEVENT') { cur = { exdates: [] }; continue; }
    if (ln === 'END:VEVENT') { if (cur && cur.start) evs.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = ln.indexOf(':'); if (i < 0) continue;
    const head = ln.slice(0, i), val = ln.slice(i + 1), name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
    if (name === 'DTSTART') cur.start = parseDT(val, params);
    else if (name === 'DTEND') cur.end = parseDT(val, params);
    else if (name === 'DURATION') cur.dur = durMs(val);
    else if (name === 'SUMMARY') cur.title = unesc(val);
    else if (name === 'LOCATION') cur.location = unesc(val);
    else if (name === 'DESCRIPTION') cur.desc = unesc(val).slice(0, 500);
    else if (name === 'UID') cur.uid = val.trim();
    else if (name === 'STATUS') cur.status = val.trim().toUpperCase();
    else if (name === 'RRULE') cur.rrule = Object.fromEntries(val.split(';').map(p => p.split('=')).map(([a, b]) => [a.toUpperCase(), b]));
    else if (name === 'EXDATE') for (const x of val.split(',')) { const t = parseDT(x, params); if (t) cur.exdates.push(t); }
    else if (name === 'RECURRENCE-ID') cur.recId = parseDT(val, params);
  }
  return evs.filter(e => e.status !== 'CANCELLED');
}
/** Разворачивает события в окне [fromMs, toMs]. → [{title, start, end, allDay, location, uid}] */
export function expandICS(evs, fromMs, toMs) {
  const out = [], overrides = new Map();
  for (const e of evs) if (e.recId && e.uid) { const s = overrides.get(e.uid) || new Set(); s.add(key(new Date(dtToMs(e.recId)))); overrides.set(e.uid, s); }
  for (const e of evs) {
    const s0 = dtToMs(e.start), len = e.end ? Math.max(0, dtToMs(e.end) - s0) : e.dur || (e.start.allDay ? 864e5 : 3600e3);
    const push = st => { if (st + len >= fromMs && st <= toMs) out.push({ title: e.title || '(без названия)', start: st, end: st + len, allDay: e.start.allDay, location: e.location || '', desc: e.desc || '', uid: e.uid || '' }); };
    if (!e.rrule || e.recId) { push(s0); continue; }
    const r = e.rrule, freq = r.FREQ, iv = Math.max(1, +r.INTERVAL || 1), count = +r.COUNT || 0;
    const until = r.UNTIL ? dtToMs(parseDT(r.UNTIL, '')) + (/T/.test(r.UNTIL) ? 0 : 864e5 - 1) : Infinity;
    const ex = new Set(e.exdates.map(t => key(new Date(dtToMs(t))))), ov = overrides.get(e.uid) || new Set();
    const byday = (r.BYDAY || '').split(',').filter(Boolean).map(x => { const m = x.match(/^([+-]?\d+)?([A-Z]{2})$/); return m ? { n: m[1] ? +m[1] : 0, wd: WDK[m[2]] } : null; }).filter(Boolean);
    const bymd = (r.BYMONTHDAY || '').split(',').filter(Boolean).map(Number);
    const base = new Date(e.start.y, e.start.mo, e.start.d), baseMon = monday(base);
    let n = 0;
    for (let i = 0, d = base; i < 4000; i++, d = addDays(d, 1)) {
      const dk = key(d), ms0 = d.getTime(); if (ms0 > toMs || ms0 > until) break;
      let ok = false;
      if (freq === 'DAILY') ok = Math.round((ms0 - base.getTime()) / 864e5) % iv === 0 && (!byday.length || byday.some(b => b.wd === d.getDay()));
      else if (freq === 'WEEKLY') ok = Math.round((monday(d) - baseMon) / (7 * 864e5)) % iv === 0 && (byday.length ? byday.some(b => b.wd === d.getDay()) : d.getDay() === base.getDay());
      else if (freq === 'MONTHLY') {
        const mdiff = (d.getFullYear() - base.getFullYear()) * 12 + d.getMonth() - base.getMonth();
        if (mdiff % iv === 0) {
          if (bymd.length) ok = bymd.some(x => x > 0 ? d.getDate() === x : d.getDate() === new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() + x + 1);
          else if (byday.length) ok = byday.some(b => { if (b.wd !== d.getDay()) return false; if (!b.n) return true; const nth = Math.ceil(d.getDate() / 7); const last = Math.ceil((new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1) / 7); return b.n > 0 ? nth === b.n : last === -b.n; });
          else ok = d.getDate() === base.getDate();
        }
      } else if (freq === 'YEARLY') ok = (d.getFullYear() - base.getFullYear()) % iv === 0 && d.getMonth() === base.getMonth() && d.getDate() === base.getDate();
      if (!ok) continue;
      n++; if (count && n > count) break;
      if (ex.has(dk) || ov.has(dk)) continue;
      const t = e.start; const st = t.allDay ? ms0 : t.utc ? Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi) + (s0 - Date.UTC(t.y, t.mo, t.d, t.h, t.mi)) : t.tz ? zonedToUtc(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi, t.tz) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi).getTime();
      push(st);
    }
  }
  return out;
}

/* ---------- Excel (.xlsx) ---------- */
const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const colName = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
/** sheets: [{name, rows:[[...]]}] — первая строка заголовок. Возвращает Uint8Array. */
export function buildXlsx(sheets) {
  const files = {};
  files['[Content_Types].xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  files['_rels/.rels'] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  files['xl/workbook.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  files['xl/_rels/workbook.xml.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  files['xl/styles.xml'] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EAF8"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>');
  sheets.forEach((s, i) => {
    const widths = (s.rows[0] || []).map((_, c) => Math.min(60, Math.max(8, ...s.rows.map(r => String(r[c] ?? '').length + 2))));
    const rows = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
      const ref = colName(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : '';
      if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:${colName(Math.max(0, (s.rows[0] || []).length - 1))}${Math.max(1, s.rows.length)}"/></worksheet>`);
  });
  return zipSync(files, { level: 6 });
}
