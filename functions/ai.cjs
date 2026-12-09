// ИИ для Telegram-бота: Gemini через Firebase AI Logic (тот же бесплатный доступ, что у приложения).
// parse({text}|{audio, mime}) → запись ежедневника (как parseLocal) + transcript; null, если ИИ недоступен.
const core = require('./core.cjs');

const MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const FREQ = ['daily', 'weekdays', 'weekly', 'monthly'];
const PR = ['low', 'normal', 'high', 'urgent'];

function prompt(source) {
  const n = new Date(), hm = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
  return `Ты разбираешь ${source} пользователя в одну запись ежедневника.
Сейчас: ${core.key(n)} ${hm}, ${WD[n.getDay()]}.
Ответь только JSON-объектом:
{"transcript":"точный текст сказанного (для голосового) или исходная фраза","type":"meeting"|"task","title":"короткое название без даты, времени и тегов","date":"YYYY-MM-DD"|null,"start":"HH:MM"|null,"end":"HH:MM"|null,"priority":"low"|"normal"|"high"|"urgent","tags":["слово"],"people":["Имя"],"place":"место или ссылка"|"","repeat":"none"|"daily"|"weekdays"|"weekly"|"monthly","until":"YYYY-MM-DD"|null,"remind":минуты_до_начала|null,"subtasks":["пункт"],"comment":"прочие детали или пустая строка"}
Правила: относительные даты считай от текущей даты; встреча/созвон/звонок/переговоры/планёрка → meeting, иначе task; если названа длительность — посчитай end; у встречи без конца end = start + 60 мин; «срочно» → urgent, «важно» → high, «не горит» → low, иначе normal; теги — слова после «тег/теги» и слова с #, нижний регистр; people — с кем встреча; «напомни за N» → remind в минутах; у встречи со временем без указания напоминания remind = 15; subtasks — если перечислены шаги. Если в сообщении нет дела или встречи — title пустой.`;
}

function normalize(o) {
  if (!o || typeof o !== 'object') return null;
  const tm = v => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : null), dt = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const r = { transcript: String(o.transcript || '').slice(0, 2000) };
  r.type = o.type === 'meeting' ? 'meeting' : 'task';
  r.title = String(o.title || '').slice(0, 200).trim();
  r.date = dt(o.date); r.start = tm(o.start); r.end = tm(o.end); if (r.end && (!r.start || r.end <= r.start)) r.end = null;
  r.priority = PR.includes(o.priority) ? o.priority : 'normal';
  r.tags = Array.isArray(o.tags) ? [...new Set(o.tags.map(t => String(t).replace(/^#/, '').toLowerCase().trim()).filter(Boolean))].slice(0, 10) : [];
  r.people = Array.isArray(o.people) ? o.people.map(x => String(x).trim()).filter(Boolean).slice(0, 20) : [];
  r.place = String(o.place || '').slice(0, 500);
  r.repeat = FREQ.includes(o.repeat) ? { freq: o.repeat, until: dt(o.until) } : null; if (r.repeat && !r.date) r.date = core.key(new Date());
  r.remind = o.remind !== null && o.remind !== '' && Number.isFinite(+o.remind) ? Math.max(0, Math.round(+o.remind)) : null;
  r.subtasks = Array.isArray(o.subtasks) ? o.subtasks.map(x => String(x).slice(0, 200).trim()).filter(Boolean).slice(0, 20) : [];
  r.comment = String(o.comment || '').slice(0, 4000);
  return r;
}

/** cfg: {apiKey, projectId, appId}. */
function makeAI(cfg) {
  if (!cfg || !cfg.apiKey || !cfg.projectId) return null;
  let good = null, disabled = '';
  async function gen(parts) {
    if (disabled) throw new Error(disabled);
    const list = good ? [good, ...MODELS.filter(m => m !== good)] : MODELS;
    let last;
    for (const m of list) {
      const url = `https://firebasevertexai.googleapis.com/v1beta/projects/${cfg.projectId}/models/${m}:generateContent`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.apiKey, ...(cfg.appId ? { 'X-Firebase-Appid': cfg.appId } : {}) },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { good = m; return (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''); }
      const msg = `${r.status} ${j.error ? j.error.message : ''}`;
      last = new Error(msg);
      if (r.status === 404 || /not found|not supported/i.test(msg)) continue;
      if (r.status === 403 || /disabled|has not been used|SERVICE_DISABLED|blocked/i.test(msg)) { disabled = 'ИИ не включён: ' + msg; }
      throw last;
    }
    throw last || new Error('нет доступной модели');
  }
  return {
    async parse({ text, audio, mime }) {
      const parts = audio
        ? [{ inlineData: { mimeType: mime || 'audio/ogg', data: audio.toString('base64') } }, { text: prompt('голосовое сообщение') }]
        : [{ text: prompt('сообщение') + `\nСообщение: """${String(text).slice(0, 2000)}"""` }];
      const t = (await gen(parts)).trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
      return normalize(JSON.parse(t));
    },
  };
}
module.exports = { makeAI, normalize };
