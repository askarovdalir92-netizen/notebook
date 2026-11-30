// Фон плагина: открывает ежедневник и показывает напоминания, даже если вкладка закрыта.
const APP = chrome.runtime.getURL('index.html');

async function openApp(query = '') {
  const ctx = chrome.runtime.getContexts ? await chrome.runtime.getContexts({ contextTypes: ['TAB'] }).catch(() => []) : [];
  const t = ctx.find(c => c.tabId >= 0 && (c.documentUrl || '').startsWith(APP));
  if (t) {
    const tab = await chrome.tabs.update(t.tabId, query ? { active: true, url: APP + query } : { active: true });
    if (tab) await chrome.windows.update(tab.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: APP + query });
  }
}
chrome.action.onClicked.addListener(() => openApp());

// Быстрое окно добавления: горячая клавиша и пункт контекстного меню.
function quickWindow(params = {}) {
  const q = new URLSearchParams({ action: 'add', quick: '1', ...params });
  chrome.windows.create({ url: APP + '?' + q.toString(), type: 'popup', width: 560, height: 760 });
}
chrome.commands.onCommand.addListener(cmd => { if (cmd === 'quick-add') quickWindow(); if (cmd === 'toggle-widget') toggleWidget(); });

// Плавающий виджет поверх вкладок.
async function toggleWidget(force) {
  const { widget = {} } = await chrome.storage.local.get('widget');
  const open = force === undefined ? !widget.open : force;
  await chrome.storage.local.set({ widget: { ...widget, open, collapsed: false } });
  if (open) {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
    if (tab && /^https?:/.test(tab.url || '')) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['widget.js'] }).catch(() => {});
  }
  return open;
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg && msg.type === 'openApp') { openApp(); reply({ ok: true }); }
  if (msg && msg.type === 'toggleWidget') { toggleWidget(msg.open).then(open => reply({ open })); return true; }
});
function setupMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'add-sel', title: 'В ежедневник: «%s»', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'add-page', title: 'В ежедневник: эта страница', contexts: ['page', 'link'] });
    chrome.contextMenus.create({ id: 'widget', title: 'Виджет поверх вкладок (Alt+Shift+W)', contexts: ['action', 'page'] });
  });
}
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'widget') { toggleWidget(); return; }
  const text = (info.selectionText || (info.menuItemId === 'add-page' ? (info.linkUrl ? '' : tab && tab.title) : '') || '').slice(0, 4000);
  const url = info.linkUrl || info.pageUrl || (tab && tab.url) || '';
  quickWindow({ text, url: /^https:\/\//.test(url) ? url : '' });
});

async function plan(list) {
  const all = await chrome.alarms.getAll();
  await Promise.all(all.filter(a => a.name.startsWith('r|')).map(a => chrome.alarms.clear(a.name)));
  const msgs = {};
  for (const r of (list || []).slice(0, 100)) {
    if (!r || r.at <= Date.now()) continue;
    const name = 'r|' + r.key;
    msgs[name] = r;
    await chrome.alarms.create(name, { when: r.at });
  }
  await chrome.storage.local.set({ msgs });
}
async function replan() {
  const { reminders } = await chrome.storage.local.get('reminders');
  await plan(reminders || []);
}
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.reminders) plan(c.reminders.newValue || []);
  if (c.nowmsg && c.nowmsg.newValue) showNow(c.nowmsg.newValue);
});
async function showNow(m) {
  const nid = 'n|' + Date.now() + '|now';
  const { snz = {} } = await chrome.storage.local.get('snz');
  snz[nid] = { id: m.id || '', k: '', body: m.body, key: nid, now: true };
  await chrome.storage.local.set({ snz });
  chrome.notifications.create(nid, { type: 'basic', iconUrl: 'icons/icon128.png', title: 'Ежедневник', message: m.body, priority: 1 });
}
chrome.runtime.onInstalled.addListener(() => { replan(); setupMenus(); });
chrome.runtime.onStartup.addListener(setupMenus);
chrome.runtime.onStartup.addListener(replan);

async function lookup(name) {
  const { msgs = {}, snz = {} } = await chrome.storage.local.get(['msgs', 'snz']);
  return { r: msgs[name] || snz[name], snz };
}
chrome.alarms.onAlarm.addListener(async a => {
  if (!a.name.startsWith('r|') && !a.name.startsWith('s|')) return;
  const { r, snz } = await lookup(a.name);
  if (!r) return;
  if (a.name.startsWith('s|')) { delete snz[a.name]; }
  const nid = 'n|' + Date.now() + '|' + Math.random().toString(36).slice(2, 6);
  snz[nid] = r;
  await chrome.storage.local.set({ snz });
  chrome.notifications.create(nid, {
    type: 'basic', iconUrl: 'icons/icon128.png', title: 'Ежедневник', message: r.body,
    buttons: [{ title: 'Отложить на 10 минут' }, { title: 'Отложить на 1 час' }],
    requireInteraction: true, priority: 2,
  });
});
chrome.notifications.onButtonClicked.addListener(async (nid, idx) => {
  const { r, snz } = await lookup(nid);
  chrome.notifications.clear(nid);
  if (!r) return;
  delete snz[nid];
  const name = 's|' + Date.now();
  snz[name] = r;
  await chrome.storage.local.set({ snz });
  await chrome.alarms.create(name, { when: Date.now() + (idx === 0 ? 10 : 60) * 60000 });
});
chrome.notifications.onClicked.addListener(async nid => {
  const { r, snz } = await lookup(nid);
  chrome.notifications.clear(nid);
  delete snz[nid];
  await chrome.storage.local.set({ snz });
  if (r && r.id === '__close') return openApp('?action=close');
  if (r && r.id === '__week') return openApp('?action=week');
  await openApp(r && r.id ? '?open=' + encodeURIComponent(r.id) + '&k=' + encodeURIComponent(r.k || '') : '');
});
chrome.notifications.onClosed.addListener(async nid => {
  const { snz = {} } = await chrome.storage.local.get('snz');
  if (snz[nid]) { delete snz[nid]; await chrome.storage.local.set({ snz }); }
});
