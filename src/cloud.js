// Синхронизация через Firebase: вход по email и паролю, данные в Firestore users/{uid}/items/{id}.
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, inMemoryPersistence, setPersistence, onAuthStateChanged,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth/web-extension';
import {
  initializeFirestore, persistentLocalCache, memoryLocalCache,
  collection, doc, setDoc, deleteDoc, onSnapshot, getDoc, getDocFromServer, updateDoc, addDoc, query, orderBy, limit, where, arrayUnion,
} from 'firebase/firestore';
import { parseConfig } from './parsecfg.js';

/* global __FIREBASE_CONFIG__ */
const BAKED = typeof __FIREBASE_CONFIG__ !== 'undefined' ? parseConfig(__FIREBASE_CONFIG__) : null;
const LS_KEY = 'planner.fbconfig';
const lsGet = () => { try { return localStorage.getItem(LS_KEY) || ''; } catch (e) { return ''; } };
const lsSet = v => { try { localStorage.setItem(LS_KEY, v); } catch (e) { /* ignore */ } };

let app = null, auth = null, fs = null, authCb = () => {}, startedWith = null;

// Firestore: база может называться «(default)» или иначе (например, «default»).
// Ищем ту, что отвечает, и запоминаем выбор.
const DB_KEY = 'planner.dbid';
const dbSaved = () => { try { return localStorage.getItem(DB_KEY) || ''; } catch (e) { return ''; } };
const dbs = {};
let dbCfg = '', dbChecked = false;
function openDb(id) {
  if (dbs[id]) return dbs[id];
  const third = id === '(default)' ? undefined : id;
  try { dbs[id] = initializeFirestore(app, { localCache: persistentLocalCache() }, third); }
  catch (e) { dbs[id] = initializeFirestore(app, { localCache: memoryLocalCache() }, third); }
  return dbs[id];
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r({ code: 'unavailable' }), ms))]);
async function dbAlive(db) {
  try { await withTimeout(getDocFromServer(doc(db, 'meta', 'settings')), 8000); return true; }
  catch (e) { return !(e && (e.code === 'unavailable' || e.code === 'not-found' || /does not exist/i.test(e.message || ''))); }
}
async function pickDb() {
  if (dbChecked) return;
  // База указана в настройках или уже найдена раньше — без проверочных запросов.
  if (dbCfg || dbSaved()) { dbChecked = true; return; }
  const ids = [...new Set([dbCfg, dbSaved(), '(default)', 'default'].filter(Boolean))];
  for (const id of ids) {
    const db = openDb(id);
    if (await dbAlive(db)) { fs = db; dbChecked = true; try { localStorage.setItem(DB_KEY, id); } catch (e) { /* ignore */ } return; }
  }
  throw { code: 'unavailable' };
}

function start(cfg) {
  if (app) return;
  app = initializeApp(cfg);
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence] });
  dbCfg = cfg.databaseId || '';
  fs = openDb(dbCfg || dbSaved() || '(default)');
  startedWith = JSON.stringify(cfg);
  onAuthStateChanged(auth, u => authCb(u));
}

export const cloud = {
  baked: !!BAKED,
  savedText: lsGet,
  /** Запускает Firebase, если настройки уже есть. Возвращает true, если запущен. */
  boot() {
    const cfg = BAKED || parseConfig(lsGet());
    if (!cfg) return false;
    try { start(cfg); return true; } catch (e) { console.error(e); return false; }
  },
  /** Применяет настройки из формы. 'reload' — нужно перезапустить страницу (сменили проект). */
  useConfig(text) {
    if (BAKED) return 'ok';
    const cfg = parseConfig(text);
    if (!cfg) return 'bad';
    lsSet(text);
    if (app) return JSON.stringify(cfg) === startedWith ? 'ok' : 'reload';
    try { start(cfg); return 'ok'; } catch (e) { return 'bad'; }
  },
  onAuth(cb) { authCb = cb; if (!auth) cb(null); },
  user() { return auth ? auth.currentUser : null; },
  /** remember=false — сессия только до закрытия приложения. */
  signIn: async (e, p, remember = true) => { await setPersistence(auth, remember ? indexedDBLocalPersistence : inMemoryPersistence); return signInWithEmailAndPassword(auth, e, p); },
  signUp: async (e, p, remember = true) => { await setPersistence(auth, remember ? indexedDBLocalPersistence : inMemoryPersistence); return createUserWithEmailAndPassword(auth, e, p); },
  signOut: () => (auth ? signOut(auth) : Promise.resolve()),
  resetPassword: e => sendPasswordResetEmail(auth, e),
  setName: n => (auth && auth.currentUser ? updateProfile(auth.currentUser, { displayName: n }) : Promise.resolve()),
  ready: () => !!fs,

  /* ---- аккаунт и доступ ---- */
  async regMode() {
    try { const s = await getDoc(doc(fs, 'meta', 'settings')); return (s.exists() && s.data().regMode) || 'approval'; }
    catch (e) { return 'approval'; }
  },
  setRegMode: m => setDoc(doc(fs, 'meta', 'settings'), { regMode: m, updated: Date.now() }, { merge: true }),
  setMeta: data => setDoc(doc(fs, 'meta', 'settings'), { ...data, updated: Date.now() }, { merge: true }),
  /** Находит или создаёт учётную запись. Возвращает { acc, created } или { closed: true }. */
  async ensureAccount(user, name, platformKind) {
    await pickDb();
    const r = doc(fs, 'accounts', user.uid);
    const s = await getDoc(r);
    if (s.exists()) return { acc: s.data(), created: false };
    const base = { uid: user.uid, email: user.email || '', name: name || user.displayName || '', createdAt: Date.now(), lastSeen: Date.now(), platform: platformKind, stats: {} };
    try { await setDoc(r, { ...base, role: 'admin', status: 'active' }); }   // пройдёт только для главного администратора из правил
    catch (e) {
      const mode = await this.regMode();
      if (mode === 'closed') return { closed: true };
      await setDoc(r, { ...base, role: 'user', status: mode === 'open' ? 'active' : 'pending' });
    }
    return { acc: (await getDoc(r)).data(), created: true };
  },
  watchAccount: (uid, cb, err) => onSnapshot(doc(fs, 'accounts', uid), s => cb(s.exists() ? s.data() : null), err),
  touch: (uid, data) => updateDoc(doc(fs, 'accounts', uid), data),
  log: (u, type, platformKind, extra = {}) => addDoc(collection(fs, 'activity'), { ...extra, uid: u.uid, email: u.email || '', type, platform: platformKind, at: Date.now() }),

  /* ---- админка ---- */
  watchAccounts: (cb, err) => onSnapshot(collection(fs, 'accounts'), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), err),
  watchActivity: (cb, err) => onSnapshot(query(collection(fs, 'activity'), orderBy('at', 'desc'), limit(200)), s => cb(s.docs.map(d => d.data())), err),
  watchSettings: (cb, err) => onSnapshot(doc(fs, 'meta', 'settings'), s => cb(s.exists() ? s.data() : {}), err),
  setAccount: (uid, data) => updateDoc(doc(fs, 'accounts', uid), data),

  /* ---- команда ---- */
  setDirectory: (uid, data) => setDoc(doc(fs, 'directory', uid), { ...data, uid, updated: Date.now() }, { merge: true }),
  deleteDirectory: uid => deleteDoc(doc(fs, 'directory', uid)),
  watchDirectory: (cb, err) => onSnapshot(collection(fs, 'directory'), s => cb(s.docs.map(d => ({ ...d.data(), uid: d.id }))), err),
  watchTeam: (uid, cb, err) => onSnapshot(query(collection(fs, 'team'), where('members', 'array-contains', uid)), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), err),
  watchTeamGoalsAll: (cb, err) => onSnapshot(query(collection(fs, 'team'), where('kind', '==', 'goal')), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), err),
  teamSet: (id, body) => setDoc(doc(fs, 'team', id), body, { merge: true }),
  teamDelete: id => deleteDoc(doc(fs, 'team', id)),
  teamComment: (id, c) => updateDoc(doc(fs, 'team', id), { comments: arrayUnion(c), updated: Date.now() }),
  teamRespond: (id, uid, v) => updateDoc(doc(fs, 'team', id), { ['responses.' + uid]: v, updated: Date.now() }),

  /* ---- Telegram ---- */
  tgLink: (code, data) => setDoc(doc(fs, 'tglink', code), data),
  watchTelegram: (uid, cb, err) => onSnapshot(doc(fs, 'telegram', uid), s => cb(s.exists() ? s.data() : null), err),
  tgUpdate: (uid, data) => updateDoc(doc(fs, 'telegram', uid), data),
  tgUnlink: uid => deleteDoc(doc(fs, 'telegram', uid)),
  /** Коллекция пользователя с тем же интерфейсом, что использует приложение. */
  collection(uid) {
    const c = collection(fs, 'users', uid, 'items');
    return {
      doc: id => ({ set: b => setDoc(doc(c, id), b), delete: () => deleteDoc(doc(c, id)) }),
      onSnapshot: (next, err) => onSnapshot(c, { includeMetadataChanges: true },
        s => next({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })), metadata: { fromCache: s.metadata.fromCache } }),
        err),
    };
  },
};

export function authErrorText(e) {
  const c = (e && e.code) || '';
  const m = {
    'auth/invalid-credential': 'Неверный email или пароль',
    'auth/wrong-password': 'Неверный email или пароль',
    'auth/user-not-found': 'Такого аккаунта нет — нажмите «Создать аккаунт»',
    'auth/email-already-in-use': 'Такой аккаунт уже есть — нажмите «Войти»',
    'auth/weak-password': 'Пароль должен быть не короче 6 символов',
    'auth/invalid-email': 'Проверьте email',
    'auth/missing-password': 'Введите пароль',
    'auth/network-request-failed': 'Нет связи с интернетом',
    'auth/too-many-requests': 'Слишком много попыток, попробуйте позже',
    'auth/operation-not-allowed': 'В Firebase не включён вход по Email/Password (Authentication → Sign-in method)',
    'auth/configuration-not-found': 'В Firebase не включена Authentication с входом по Email/Password',
    'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Неверный apiKey в настройках Firebase',
    'auth/invalid-api-key': 'Неверный apiKey в настройках Firebase',
  };
  if (c === 'resource-exhausted') return 'Исчерпан бесплатный дневной лимит базы Firebase. Он обновится в 13:00 по Алматы (полночь по Калифорнии)';
  if (c === 'unavailable') return 'База Firestore не отвечает: проверьте интернет и что база создана (Firestore Database). Окно превью в чате к серверу не подключается — откройте плагин или APK';
  if (c === 'permission-denied') return 'Нет доступа к базе — проверьте правила Firestore';
  return m[c] || 'Не удалось войти: ' + (c || (e && e.message) || 'ошибка');
}
