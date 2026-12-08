// Бесплатный запуск Telegram-бота через GitHub Actions (без Cloud Functions и тарифа Blaze).
// Каждый запуск работает ~5 минут: отвечает на сообщения (long polling) и раз в минуту шлёт напоминания.
// Переменные: TELEGRAM_TOKEN, FIREBASE_SERVICE_ACCOUNT (JSON ключа сервисного аккаунта), FIRESTORE_DB (по умолчанию «default»).
const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');
const { makeBot } = require('./bot.cjs');

const token = (process.env.TELEGRAM_TOKEN || '').trim();
let sa;
try { sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || ''); } catch (e) { sa = null; }
if (!token) { console.error('Нет секрета TELEGRAM_TOKEN'); process.exit(1); }
if (!sa || !sa.private_key) { console.error('Секрет FIREBASE_SERVICE_ACCOUNT пуст или это не JSON ключа сервисного аккаунта'); process.exit(1); }

const app = admin.initializeApp({ credential: admin.credential.cert(sa), projectId: sa.project_id });
const dbId = (process.env.FIRESTORE_DB || 'default').trim();
const db = dbId === '(default)' ? getFirestore(app) : getFirestore(app, dbId);
const bot = makeBot(db, token);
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
      if (!m || !m.chat || typeof m.text !== 'string') continue;
      try { await bot.handle(m.chat.id, m.text.trim(), m.from || {}); }
      catch (e) { console.error('Сообщение:', e.message); await bot.send(m.chat.id, 'Не получилось обработать сообщение, попробуйте ещё раз.').catch(() => {}); }
    }
    if (up.result.length) await stateRef.set({ offset }, { merge: true });
  }
  console.log('Сеанс завершён');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
