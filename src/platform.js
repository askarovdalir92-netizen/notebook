// Различия платформ: Android-приложение (Capacitor), плагин Chrome, обычный браузер.
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

const native = Capacitor.isNativePlatform();
const inWidget = new URLSearchParams(location.search).get('widget') === '1';
const ext = !native && typeof chrome !== 'undefined' && !!(chrome.runtime && chrome.runtime.id) && !!chrome.storage;
let onOpen = () => {}, onAction = () => {};
const CH = 'reminders';

const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return Math.abs(h % 2000000000) + 1; };

/* ---------- голос ---------- */
function webSpeech() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  let r = null, cbP, cbF, cbS, stopping = null;
  return {
    start() {
      return new Promise((res, rej) => {
        r = new SR(); r.lang = 'ru-RU'; r.interimResults = true; r.continuous = true;
        r.onstart = () => { cbS && cbS({ state: 'listening' }); res(); };
        r.onresult = e => {
          let interim = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const t = e.results[i][0].transcript;
            if (e.results[i].isFinal) cbF && cbF({ text: t.trim() }); else interim += t;
          }
          cbP && cbP({ text: interim.trim() });
        };
        r.onerror = e => {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') rej({ code: 'not_granted' });
          else if (e.error !== 'no-speech' && e.error !== 'aborted') rej({ code: e.error });
        };
        r.onend = () => { r = null; cbS && cbS({ state: 'idle', reason: 'ended' }); if (stopping) { stopping(); stopping = null; } };
        try { r.start(); } catch (e) { rej({ code: 'failed' }); }
      });
    },
    stop() {
      return new Promise(res => {
        if (!r) { res(); return; }
        stopping = res; try { r.stop(); } catch (e) { res(); }
        setTimeout(res, 1500);
      });
    },
    onPartial(f) { cbP = f; }, onFinal(f) { cbF = f; }, onState(f) { cbS = f; },
  };
}
function nativeSpeech() {
  let cbP, cbF, cbS, last = '', active = false;
  const flush = () => { if (last) cbF && cbF({ text: last }); last = ''; };
  SpeechRecognition.addListener('partialResults', d => { last = (d.matches && d.matches[0]) || ''; cbP && cbP({ text: last }); });
  SpeechRecognition.addListener('listeningState', d => {
    if (d.status === 'stopped' && active) { active = false; flush(); cbS && cbS({ state: 'idle', reason: 'ended' }); }
  });
  return {
    async start() {
      const a = await SpeechRecognition.available().catch(() => ({ available: false }));
      if (!a.available) throw { code: 'unavailable' };
      let p = await SpeechRecognition.checkPermissions();
      if (p.speechRecognition !== 'granted') p = await SpeechRecognition.requestPermissions();
      if (p.speechRecognition !== 'granted') throw { code: 'not_granted' };
      last = ''; active = true; cbS && cbS({ state: 'listening' });
      SpeechRecognition.start({ language: 'ru-RU', partialResults: true, popup: false, maxResults: 1 })
        .catch(() => { if (active) { active = false; flush(); cbS && cbS({ state: 'idle', reason: 'error' }); } });
    },
    async stop() {
      if (!active) return;
      active = false;
      await SpeechRecognition.stop().catch(() => {});
      await new Promise(r => setTimeout(r, 300));
      flush();
    },
    onPartial(f) { cbP = f; }, onFinal(f) { cbF = f; }, onState(f) { cbS = f; },
  };
}

/* ---------- напоминания ---------- */
async function nativeInit() {
  await LocalNotifications.createChannel({ id: CH, name: 'Напоминания', description: 'Встречи и задачи', importance: 5, visibility: 1, vibration: true }).catch(() => {});
  await LocalNotifications.registerActionTypes({ types: [{ id: 'REM', actions: [
    { id: 's10', title: '+10 мин' }, { id: 's60', title: '+1 час' }, { id: 'open', title: 'Открыть' }] }] }).catch(() => {});
  LocalNotifications.addListener('localNotificationActionPerformed', a => {
    const n = a.notification || {}, x = n.extra || {};
    if (a.actionId === 's10' || a.actionId === 's60') {
      const min = a.actionId === 's10' ? 10 : 60;
      LocalNotifications.schedule({ notifications: [{
        id: hash('snz' + x.id + Date.now()), title: 'Ежедневник', body: x.body || n.body || '', channelId: CH,
        schedule: { at: new Date(Date.now() + min * 60000), allowWhileIdle: true }, actionTypeId: 'REM',
        extra: { ...x, snooze: true } }] }).catch(() => {});
    } else if (x.id) onOpen(x.id, x.k);
  });
  const handleUrl = u => { try { const url = new URL(u); const a = (url.host || url.pathname.replace(/^\/+/, '')).split('/')[0]; if (a) onAction(a, Object.fromEntries(url.searchParams)); } catch (e) { /* ignore */ } };
  App.addListener('appUrlOpen', e => handleUrl(e.url));
  const l = await App.getLaunchUrl().catch(() => null); if (l && l.url) handleUrl(l.url);
}
function b64(bytes) { let s = ''; const ch = 0x8000; for (let i = 0; i < bytes.length; i += ch) s += String.fromCharCode.apply(null, bytes.subarray(i, i + ch)); return btoa(s); }
async function nativeSchedule(list) {
  const perm = await LocalNotifications.checkPermissions().catch(() => ({ display: 'denied' }));
  if (perm.display !== 'granted') return;
  const pend = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
  const old = pend.notifications.filter(n => !(n.extra && n.extra.snooze));
  if (old.length) await LocalNotifications.cancel({ notifications: old.map(n => ({ id: n.id })) }).catch(() => {});
  if (!list.length) return;
  await LocalNotifications.schedule({ notifications: list.map(r => ({
    id: hash(r.key), title: 'Ежедневник', body: r.body, channelId: CH,
    schedule: { at: new Date(r.at), allowWhileIdle: true }, actionTypeId: 'REM',
    extra: { id: r.id, k: r.k, body: r.body } })) }).catch(e => console.warn('schedule', e));
}

export const platform = {
  kind: native ? 'android' : ext ? 'extension' : 'web',
  widget: inWidget,
  /** Записать данные для плавающего виджета (значок, цвета шапки). */
  widgetSet(data) { if (ext) chrome.storage.local.set(data).catch(() => {}); },
  /** Показать или скрыть виджет поверх вкладок. */
  toggleWidget(open) { if (!ext) return Promise.resolve(null); return chrome.runtime.sendMessage({ type: 'toggleWidget', open }).then(r => r && r.open).catch(() => null); },
  nativeReminders: native || ext,
  async init(opts) {
    onOpen = opts.onOpen || onOpen; onAction = opts.onAction || onAction;
    if (native) await nativeInit();
    const q = new URLSearchParams(location.search);
    if (q.get('open')) { const id = q.get('open'), k = q.get('k'); opts.onOpenLater && opts.onOpenLater(id, k); }
    if (q.get('action')) onAction(q.get('action'), Object.fromEntries(q));
    if (q.toString()) history.replaceState(null, '', location.pathname);
  },
  speech() { return native ? nativeSpeech() : webSpeech(); },
  schedule(list) {
    if (native) return nativeSchedule(list);
    if (ext) return chrome.storage.local.set({ reminders: list });
  },
  /** Текст статуса уведомлений и действие по нажатию на колокольчик (или null). */
  async notifState() {
    if (native) {
      const p = await LocalNotifications.checkPermissions().catch(() => ({ display: 'denied' }));
      if (p.display !== 'granted') return { text: 'Нажмите, чтобы включить уведомления', act: () => LocalNotifications.requestPermissions() };
      const ex = await LocalNotifications.checkExactNotificationSetting().catch(() => ({ exact_alarm: 'granted' }));
      if (ex.exact_alarm !== 'granted') return { text: 'Разрешите точные будильники, чтобы напоминания приходили вовремя', act: () => LocalNotifications.changeExactNotificationSetting() };
      return { text: 'Уведомления включены — придут, даже если приложение закрыто', act: null };
    }
    if (ext) {
      const lvl = await new Promise(r => { try { chrome.notifications.getPermissionLevel(r); } catch (e) { r('granted'); } });
      return lvl === 'granted' ? { text: 'Уведомления включены — придут, пока запущен Chrome', act: null } : { text: 'Уведомления Chrome отключены в настройках системы', act: null };
    }
    const N = 'Notification' in window ? Notification.permission : null;
    if (N === 'default') return { text: 'Нажмите, чтобы разрешить уведомления', act: () => Notification.requestPermission() };
    if (N === 'granted') return { text: 'Уведомления браузера включены, пока открыта вкладка', act: null };
    return { text: 'Напоминания приходят, пока ежедневник открыт', act: null };
  },
  /** Уведомление прямо сейчас (новое поручение, комментарий). */
  notifyNow(body, extra = {}) {
    if (native) return LocalNotifications.schedule({ notifications: [{ id: hash('now' + body + Date.now()), title: 'Ежедневник', body, channelId: CH, schedule: { at: new Date(Date.now() + 1000), allowWhileIdle: true }, actionTypeId: 'REM', extra: { ...extra, body, snooze: true } }] }).catch(() => {});
    if (ext) { if (document.visibilityState === 'visible' && document.hasFocus()) return; return chrome.storage.local.set({ nowmsg: { body, id: extra.id || '', ts: Date.now() } }); }
    if (document.visibilityState !== 'visible') this.webNotify(body);
  },
  /** Сохранить или поделиться файлом. data — Uint8Array или строка. */
  async saveFile(name, mime, data) {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    if (native) {
      const r = await Filesystem.writeFile({ path: name, data: b64(bytes), directory: Directory.Cache });
      await Share.share({ title: name, files: [r.uri], dialogTitle: 'Сохранить или отправить' }).catch(e => { if (!/cancel/i.test(String(e && e.message))) throw e; });
      return;
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
  /** Разрешение плагину читать адрес календаря. Вызывать прямо из нажатия. */
  ensureHost(url) {
    if (!ext || !chrome.permissions) return Promise.resolve(true);
    try { const o = new URL(url).origin + '/*'; return chrome.permissions.request({ origins: [o] }).catch(() => false); } catch (e) { return Promise.resolve(false); }
  },
  async fetchText(url) {
    if (native) { const r = await CapacitorHttp.get({ url, responseType: 'text' }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return typeof r.data === 'string' ? r.data : String(r.data || ''); }
    const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text();
  },
  quickClose() { if (ext) { try { window.close(); } catch (e) { /* ignore */ } } },
  webNotify(msg) {
    if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('Ежедневник', { body: msg }); } catch (e) { /* ignore */ } }
  },
};
