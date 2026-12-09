// Бесплатный запуск Telegram-бота через GitHub Actions (без Cloud Functions и тарифа Blaze).
// Каждый запуск работает ~5 минут: отвечает на сообщения (long polling) и раз в минуту шлёт напоминания.
// Переменные: TELEGRAM_TOKEN, FIREBASE_SERVICE_ACCOUNT (JSON ключа сервисного аккаунта), FIRESTORE_DB (по умолчанию «default»).
const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');
const fs = require('fs');
const path = require('path');
const { makeBot } = require('./bot.cjs');
const { makeAI } = require('./ai.cjs');

const token = (process.env.TELEGRAM_TOKEN || '').trim();
const { readSA } = require('./sa.cjs');
const rawSA = process.env.FIREBASE_SERVICE_ACCOUNT || '';
const sa = readSA(rawSA);
if (!sa) console.error('Диагностика ключа:', JSON.stringify({ length: rawSA.length, lines: rawSA.split('\n').length, braces: (rawSA.match(/[{}]/g) || []).length,
  private_key: /private_key/.test(rawSA), client_email: /client_email/.test(rawSA), project_id: /project_id/.test(rawSA), BEGIN: /BEGIN PRIVATE KEY/.test(rawSA),
  type: /service_account/.test(rawSA), smart: (rawSA.match(/[“”«»‘’]/g) || []).length, first: rawSA.trim().slice(0, 1) === '{' ? '{' : 'другое' }));
if (!token) { console.error('Нет секрета TELEGRAM_TOKEN'); process.exit(1); }
if (!sa || !sa.private_key) { console.error('Секрет FIREBASE_SERVICE_ACCOUNT пуст или это не JSON ключа сервисного аккаунта'); process.exit(1); }

const app = admin.initializeApp({ credential: admin.credential.cert(sa), projectId: sa.project_id || 'notebook-bc62b' });
const dbId = (process.env.FIRESTORE_DB || 'default').trim();
const db = dbId === '(default)' ? getFirestore(app) : getFirestore(app, dbId);
// ИИ (голос и разбор текста) — через Firebase AI Logic с публичными настройками приложения из firebase-config.txt.
let ai = null;
try {
  const txt = fs.readFileSync(path.join(__dirname, '..', 'firebase-config.txt'), 'utf8');
  const f = k => (txt.match(new RegExp(k + '\\s*:\\s*["\']([^"\']+)')) || [])[1];
  ai = makeAI({ apiKey: f('apiKey'), projectId: f('projectId'), appId: f('appId') });
} catch (e) { console.log('ИИ не настроен:', e.message); }
const bot = makeBot(db, token, ai);
const RUN_MS = Number(process.env.RUN_MS || 290000);
const started = Date.now();
const stateRef = db.doc('meta/tgbot');

(async () => {
  const me = await bot.tg('getMe', {});
  if (!me.ok) { console.error('Telegram не принял токен:', me.description); process.exit(1); }
  console.log('Бот: @' + me.result.username);
  // Имя бота — в настройки, чтобы в приложении появилась кнопка «Подключить Telegram».
  const meta = await db.doc('meta/settings').get();
  if (!meta.exists || meta.data().tgBot !== me.result.username) await db.doc('meta/settings').set({ tgBot: me.result.username }, { merge: true });
  if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' && ai) {
    try { const r = await ai.parse({ text: 'Созвон с банком завтра в 15' }); console.log('ИИ: работает —', r && r.title ? `«${r.title}», ${r.date} ${r.start || ''}` : 'ответ без записи'); }
    catch (e) { console.log('ИИ: недоступен —', String(e.message).slice(0, 300)); }
  }
  await bot.tg('deleteWebhook', {});
  await bot.tg('setMyCommands', { commands: [{ command: 'today', description: 'План на сегодня' }, { command: 'week', description: 'Неделя' }, { command: 'help', description: 'Как добавлять задачи' }] });

  const st = await stateRef.get();
  let offset = (st.exists && st.data().offset) || 0;
  let lastRemind = 0;
  const lastRun = (st.exists && st.data().lastRemindAt) || 0;
  while (Date.now() - started < RUN_MS) {
    if (Date.now() - lastRemind >= 60000) {
      // Окно напоминаний покрывает время с прошлой проверки (с запасом, но не больше 30 минут).
      const since = lastRemind || lastRun || Date.now() - 6 * 60000;
      const win = Math.min(Math.max(Date.now() - since + 30000, 90000), 30 * 60000);
      try { await bot.reminders(win); } catch (e) { console.error('Напоминания:', e.message); }
      lastRemind = Date.now();
      await stateRef.set({ lastRemindAt: lastRemind, offset }, { merge: true });
    }
    const left = RUN_MS - (Date.now() - started);
    const wait = Math.max(1, Math.min(50, Math.floor((left - 5000) / 1000), Math.ceil((60000 - (Date.now() - lastRemind)) / 1000)));
    let up;
    try { up = await bot.tg('getUpdates', { offset, timeout: wait, allowed_updates: ['message', 'edited_message'] }); }
    catch (e) { console.error('getUpdates:', e.message); await new Promise(r => setTimeout(r, 3000)); continue; }
    if (!up.ok) { console.error('getUpdates:', up.description); await new Promise(r => setTimeout(r, 3000)); continue; }
    for (const u of up.result) {
      offset = u.update_id + 1;
      const m = u.message || u.edited_message;
      if (!m || !m.chat) continue;
      const v = m.voice || m.audio || m.video_note;
      if (typeof m.text !== 'string' && !v) continue;
      const voice = v ? { fileId: v.file_id, mime: v.mime_type || (m.video_note ? 'video/mp4' : 'audio/ogg') } : null;
      try { await bot.handle(m.chat.id, (m.text || m.caption || '').trim(), m.from || {}, voice); }
      catch (e) { console.error('Сообщение:', e.message); await bot.send(m.chat.id, 'Не получилось обработать сообщение, попробуйте ещё раз.').catch(() => {}); }
    }
    if (up.result.length) await stateRef.set({ offset }, { merge: true });
  }
  console.log('Сеанс завершён');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
