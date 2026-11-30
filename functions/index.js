// Сервер Telegram-бота ежедневника (Firebase Cloud Functions, 2-е поколение).
// telegram  — приём сообщений от бота: привязка чата, задачи текстом, /today, /week.
// reminders — каждые 5 минут отправляет напоминания в Telegram.
// tgsetup   — однократная регистрация вебхука: открыть …/tgsetup?token=ТОКЕН_БОТА.
const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');
const core = require('./core.cjs');

admin.initializeApp();
const db = admin.firestore();
const TOKEN = defineSecret('TELEGRAM_TOKEN');
const REGION = 'europe-west1';
const MG = core.MG;
const hookSecret = t => crypto.createHash('sha256').update(String(t)).digest('hex').slice(0, 32);

async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN.value()}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
const send = (chat, text) => tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 4000), disable_web_page_preview: true });

/** Выполняет синхронный код по часам пользователя. */
function withTz(tz, fn) {
  const prev = process.env.TZ; process.env.TZ = tz || 'Asia/Almaty';
  try { return fn(); } finally { if (prev === undefined) delete process.env.TZ; else process.env.TZ = prev; }
}
function dayText(k) {
  const t = core.key(new Date()), tm = core.key(core.addDays(new Date(), 1));
  if (k === t) return 'сегодня'; if (k === tm) return 'завтра';
  const d = core.fromKey(k); return `${d.getDate()} ${MG[d.getMonth()]}`;
}
const HELP = 'Пишите задачи обычным текстом, например:\n«Позвонить Антону завтра в 11 #туризм»\n«Встреча с банком в пятницу с 15 до 16, срочно»\n\nКоманды:\n/today — план на сегодня\n/week — встречи и задачи на 7 дней';

async function loadItems(uid) {
  const [mine, team] = await Promise.all([
    db.collection(`users/${uid}/items`).where('kind', 'in', ['item', 'habit']).get(),
    db.collection('team').where('members', 'array-contains', uid).get(),
  ]);
  return [...mine.docs.map(d => ({ ...d.data(), id: d.id })), ...team.docs.map(d => ({ ...d.data(), id: d.id, shared: true }))].filter(x => !x.deletedAt);
}
const mineToDo = (it, uid) => !(it.shared && it.type !== 'meeting' && it.assignee && it.assignee !== uid) && !(it.shared && it.type === 'meeting' && (it.responses || {})[uid] === 'no');

function agendaText(items, uid, days) {
  const out = []; const now = new Date();
  for (let i = 0; i < days; i++) {
    const d = core.addDays(now, i), k = core.key(d);
    const os = items.filter(it => it.kind !== 'habit' && core.occursOn(it, k) && !core.occDone(it, k) && mineToDo(it, uid))
      .sort((a, b) => (core.toMin(a.start) ?? -1) - (core.toMin(b.start) ?? -1));
    const hs = i === 0 ? items.filter(h => h.kind === 'habit' && core.habitOn(h, d) && !(h.log || []).includes(k)) : [];
    if (!os.length && !hs.length) continue;
    out.push(`${i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : `${d.getDate()} ${MG[d.getMonth()]}`}:`);
    for (const it of os) out.push(`${it.start ? it.start + (it.end ? '–' + it.end : '') : '•'} ${it.title}${it.priority === 'urgent' ? ' (срочно)' : ''}`);
    for (const h of hs) out.push(`○ привычка: ${h.title}`);
    out.push('');
  }
  const tk = core.key(now);
  const late = items.filter(it => it.kind !== 'habit' && !core.isRec(it) && it.type !== 'meeting' && it.date && it.date < tk && !it.done && mineToDo(it, uid)).length;
  if (late) out.push(`Просрочено: ${late}`);
  return out.join('\n').trim() || (days === 1 ? 'На сегодня ничего не запланировано.' : 'На неделю ничего не запланировано.');
}

function dueList(items, uid, from, to) {
  const out = [], n = new Date();
  for (let dd = -1; dd <= 1; dd++) {
    const d = core.addDays(n, dd), k = core.key(d), day0 = core.fromKey(k).getTime();
    for (const it of items) {
      if (it.kind === 'habit') {
        if (!it.remindAt || !core.habitOn(it, d) || (it.log || []).includes(k)) continue;
        const at = day0 + core.toMin(it.remindAt) * 60000;
        if (at > from && at <= to) out.push({ key: 'h:' + it.id + '|' + k, body: `Привычка: ${it.title}` });
        continue;
      }
      if (it.remind == null || !core.occursOn(it, k) || core.occDone(it, k) || !mineToDo(it, uid)) continue;
      const st = day0 + (core.toMin(it.start) ?? 9 * 60) * 60000, at = st - it.remind * 60000;
      if (at <= from || at > to) continue;
      const when = it.start ? (it.remind ? `через ${it.remind >= 60 && it.remind % 60 === 0 ? it.remind / 60 + ' ч' : it.remind + ' мин'}, в ${it.start}` : `начинается сейчас, ${it.start}`) : dayText(k);
      out.push({ key: it.id + '|' + k + '|' + at, body: `${it.title} — ${when}${it.place ? '\n' + it.place : ''}` });
    }
  }
  return out;
}

async function handle(chat, text, from) {
  const st = text.match(/^\/start(?:\s+([A-Za-z0-9]{4,16}))?/);
  if (st && st[1]) {
    const ref = db.doc('tglink/' + st[1].toUpperCase()); const l = await ref.get();
    if (!l.exists || Date.now() - (l.data().at || 0) > 15 * 60000) { await send(chat, 'Код устарел. Нажмите «Подключить Telegram» в настройках ежедневника ещё раз.'); return; }
    const { uid, tz, name } = l.data(); await ref.delete();
    const old = await db.collection('telegram').where('chatId', '==', chat).get();
    for (const d of old.docs) if (d.id !== uid) await d.ref.delete();
    await db.doc('telegram/' + uid).set({ chatId: chat, tz: tz || 'Asia/Almaty', remind: true, linkedAt: Date.now(), name: [from.first_name, from.last_name].filter(Boolean).join(' '), sent: {} });
    await send(chat, `Готово${name ? ', ' + name : ''}! Сюда будут приходить напоминания.\n\n${HELP}`); return;
  }
  const q = await db.collection('telegram').where('chatId', '==', chat).limit(1).get();
  if (q.empty) { await send(chat, 'Этот чат не подключён. Откройте ежедневник → Настройки → Telegram → «Подключить Telegram».'); return; }
  const link = q.docs[0], uid = link.id, tz = link.data().tz || 'Asia/Almaty';
  const acc = await db.doc('accounts/' + uid).get();
  if (!acc.exists || acc.data().status !== 'active') { await send(chat, 'Доступ к ежедневнику закрыт. Обратитесь к администратору.'); return; }
  if (/^\/(start|help)/i.test(text)) { await send(chat, HELP); return; }
  if (/^\/today/i.test(text)) { const items = await loadItems(uid); await send(chat, withTz(tz, () => agendaText(items, uid, 1))); return; }
  if (/^\/week/i.test(text)) { const items = await loadItems(uid); await send(chat, withTz(tz, () => agendaText(items, uid, 7))); return; }
  if (text.startsWith('/')) { await send(chat, HELP); return; }
  const r = withTz(tz, () => core.parseLocal(text.slice(0, 500)));
  const id = 't' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), now = Date.now();
  await db.doc(`users/${uid}/items/${id}`).set({
    kind: 'item', type: r.type, title: r.title.slice(0, 200), date: r.date, start: r.start, end: r.end, priority: r.priority, tags: r.tags, remind: r.remind,
    comment: 'Добавлено из Telegram', done: false, created: now, updated: now, repeat: r.repeat, exdates: [], doneDates: [], subtasks: [], people: [], place: r.place || '',
    goalId: null, focusDate: null, deletedAt: null,
  });
  const when = r.date ? withTz(tz, () => dayText(r.date)) + (r.start ? ' в ' + r.start + (r.end ? '–' + r.end : '') : '') : 'без даты';
  await send(chat, `Добавлено: ${r.title}\n${r.type === 'meeting' ? 'Встреча' : 'Задача'} · ${when}${r.priority === 'urgent' ? ' · срочно' : r.priority === 'high' ? ' · важно' : ''}${r.tags.length ? ' · #' + r.tags.join(' #') : ''}${r.remind != null ? ' · напомню за ' + r.remind + ' мин' : ''}`);
}

exports.telegram = onRequest({ region: REGION, secrets: [TOKEN], concurrency: 1, maxInstances: 3 }, async (req, res) => {
  if (req.method !== 'POST' || req.get('X-Telegram-Bot-Api-Secret-Token') !== hookSecret(TOKEN.value())) { res.status(403).send('forbidden'); return; }
  const m = req.body && (req.body.message || req.body.edited_message);
  if (!m || !m.chat || typeof m.text !== 'string') { res.sendStatus(200); return; }
  try { await handle(m.chat.id, m.text.trim(), m.from || {}); }
  catch (e) { console.error(e); await send(m.chat.id, 'Не получилось обработать сообщение, попробуйте ещё раз.').catch(() => {}); }
  res.sendStatus(200);
});

exports.reminders = onSchedule({ schedule: 'every 5 minutes', region: REGION, secrets: [TOKEN], timeoutSeconds: 120, maxInstances: 1 }, async () => {
  const links = await db.collection('telegram').where('remind', '==', true).get();
  const now = Date.now(), from = now - 5 * 60000 - 30000;
  for (const l of links.docs) {
    const { chatId, tz = 'Asia/Almaty', sent = {} } = l.data(), uid = l.id;
    try {
      const acc = await db.doc('accounts/' + uid).get(); if (!acc.exists || acc.data().status !== 'active') continue;
      const items = await loadItems(uid);
      const due = withTz(tz, () => dueList(items, uid, from, now));
      const ns = { ...sent }; let changed = false;
      for (const e of due) { if (ns[e.key]) continue; ns[e.key] = now; changed = true; await send(chatId, 'Напоминание: ' + e.body); }
      for (const k in ns) if (now - ns[k] > 3 * 864e5) { delete ns[k]; changed = true; }
      if (changed) await l.ref.update({ sent: ns });
    } catch (e) { console.error(uid, e); }
  }
});

exports.tgsetup = onRequest({ region: REGION, secrets: [TOKEN], maxInstances: 1 }, async (req, res) => {
  const t = String(req.query.token || ''), real = TOKEN.value();
  if (t.length !== real.length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(real))) { res.status(403).send('Неверный токен'); return; }
  const url = `https://${REGION}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/telegram`;
  const r = await tg('setWebhook', { url, secret_token: hookSecret(real), allowed_updates: ['message', 'edited_message'] });
  await tg('setMyCommands', { commands: [{ command: 'today', description: 'План на сегодня' }, { command: 'week', description: 'Неделя' }, { command: 'help', description: 'Как добавлять задачи' }] });
  res.set('content-type', 'text/plain; charset=utf-8').send(r.ok ? `Готово: бот подключён к ${url}` : 'Ошибка: ' + JSON.stringify(r));
});

// Только для локальной проверки логики.
if (process.env.EZH_TEST) exports._test = { dueList, agendaText, withTz };
