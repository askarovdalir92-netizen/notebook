// Сервер Telegram-бота ежедневника (Firebase Cloud Functions, 2-е поколение; нужен тариф Blaze).
// Бесплатная альтернатива без Cloud Functions — functions/runner.cjs через GitHub Actions.
// telegram  — приём сообщений от бота; reminders — каждые 5 минут напоминания; tgsetup — регистрация вебхука.
const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');
const { makeBot, hookSecret } = require('./bot.cjs');

admin.initializeApp();
const db = admin.firestore();
const TOKEN = defineSecret('TELEGRAM_TOKEN');
const REGION = 'europe-west1';
let botInst = null;
const bot = () => (botInst = botInst || makeBot(db, TOKEN.value()));
const send = (c, t) => bot().send(c, t);
const tg = (m, b) => bot().tg(m, b);
const handle = (c, t, f) => bot().handle(c, t, f);

exports.telegram = onRequest({ region: REGION, secrets: [TOKEN], concurrency: 1, maxInstances: 3 }, async (req, res) => {
  if (req.method !== 'POST' || req.get('X-Telegram-Bot-Api-Secret-Token') !== hookSecret(TOKEN.value())) { res.status(403).send('forbidden'); return; }
  const m = req.body && (req.body.message || req.body.edited_message);
  if (!m || !m.chat || typeof m.text !== 'string') { res.sendStatus(200); return; }
  try { await handle(m.chat.id, m.text.trim(), m.from || {}); }
  catch (e) { console.error(e); await send(m.chat.id, 'Не получилось обработать сообщение, попробуйте ещё раз.').catch(() => {}); }
  res.sendStatus(200);
});

exports.reminders = onSchedule({ schedule: 'every 5 minutes', region: REGION, secrets: [TOKEN], timeoutSeconds: 120, maxInstances: 1 }, () => bot().reminders());

exports.tgsetup = onRequest({ region: REGION, secrets: [TOKEN], maxInstances: 1 }, async (req, res) => {
  const t = String(req.query.token || ''), real = TOKEN.value();
  if (t.length !== real.length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(real))) { res.status(403).send('Неверный токен'); return; }
  const url = `https://${REGION}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/telegram`;
  const r = await tg('setWebhook', { url, secret_token: hookSecret(real), allowed_updates: ['message', 'edited_message'] });
  await tg('setMyCommands', { commands: [{ command: 'today', description: 'План на сегодня' }, { command: 'week', description: 'Неделя' }, { command: 'help', description: 'Как добавлять задачи' }] });
  res.set('content-type', 'text/plain; charset=utf-8').send(r.ok ? `Готово: бот подключён к ${url}` : 'Ошибка: ' + JSON.stringify(r));
});

// Только для локальной проверки логики.

