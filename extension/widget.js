// Плавающий виджет ежедневника поверх любых вкладок.
// Положение, размер и состояние общие для всех вкладок (chrome.storage.local → widget).
// Внутри — сам ежедневник в компактном режиме (index.html?widget=1) с живой синхронизацией.
(() => {
  if (window.top !== window || window.__ezhWidget) return;
  window.__ezhWidget = true;
  const APP = chrome.runtime.getURL('index.html?widget=1');
  const ICON = chrome.runtime.getURL('icons/icon48.png');
  const DEF = { open: false, collapsed: false, x: null, y: null, w: 380, h: 620 };
  const MINW = 300, MINH = 360, BUB = 54;
  let st = { ...DEF }, theme = {}, badge = '', host = null, root = null, box = null, bub = null, body = null, frame = null, unloadT = null;

  const css = () => `
  :host{all:initial}
  *{box-sizing:border-box}
  .box{position:fixed;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:${theme.bg || '#fff'};
    box-shadow:0 18px 50px rgba(10,14,30,.28),0 2px 8px rgba(10,14,30,.16);border:1px solid ${theme.line || 'rgba(0,0,0,.12)'};font:14px/1.3 Manrope,system-ui,-apple-system,'Segoe UI',sans-serif}
  .hd{height:38px;flex:none;display:flex;align-items:center;gap:4px;padding:0 6px 0 10px;background:${theme.band || '#3340c4'};color:${theme.onband || '#fff'};cursor:grab;user-select:none;touch-action:none}
  .hd:active{cursor:grabbing}
  .hd img{width:18px;height:18px;border-radius:5px}
  .hd .t{flex:1;font-weight:700;font-size:13px;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .hd button{all:unset;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;cursor:pointer;color:inherit;opacity:.85}
  .hd button:hover{opacity:1;background:rgba(255,255,255,.16)}
  .hd button:focus-visible{outline:2px solid ${theme.accent || '#e8472b'};outline-offset:1px}
  .hd svg{width:16px;height:16px}
  .body{flex:1;position:relative;background:${theme.bg || '#fff'}}
  .body iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent}
  .ph{position:absolute;inset:0;display:grid;place-items:center;color:#888;font-size:13px}
  .rs{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;touch-action:none;
    background:linear-gradient(135deg,transparent 50%,${theme.line || 'rgba(0,0,0,.25)'} 50%,${theme.line || 'rgba(0,0,0,.25)'} 58%,transparent 58%,transparent 70%,${theme.line || 'rgba(0,0,0,.25)'} 70%,${theme.line || 'rgba(0,0,0,.25)'} 78%,transparent 78%)}
  .drag .body iframe{pointer-events:none}
  .bub{all:unset;position:fixed;width:${BUB}px;height:${BUB}px;border-radius:50%;background:${theme.band || '#3340c4'};box-shadow:0 10px 30px rgba(10,14,30,.3);
    display:grid;place-items:center;cursor:grab;touch-action:none;border:2px solid ${theme.onband || '#fff'}}
  .bub img{width:28px;height:28px;border-radius:7px;pointer-events:none}
  .bub b{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:${theme.accent || '#e8472b'};color:${theme.onaccent || '#fff'};
    font:700 11px/20px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px ${theme.bg || '#fff'}}
  .bub b:empty{display:none}
  .bub:focus-visible{outline:3px solid ${theme.accent || '#e8472b'};outline-offset:2px}
  [hidden]{display:none!important}
  @media (prefers-reduced-motion:no-preference){.box{transition:opacity .15s}}`;

  const ic = {
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
    min: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };

  function clampState(s) {
    const vw = innerWidth, vh = innerHeight, m = 8;
    const w = Math.max(MINW, Math.min(s.w || DEF.w, vw - m * 2)), h = Math.max(MINH, Math.min(s.h || DEF.h, vh - m * 2));
    let x = s.x == null ? vw - w - 24 : s.x, y = s.y == null ? 72 : s.y;
    x = Math.max(m, Math.min(x, vw - w - m)); y = Math.max(m, Math.min(y, vh - (s.collapsed ? BUB : 38) - m));
    return { ...s, w, h, x, y };
  }
  function save() { chrome.storage.local.set({ widget: { open: st.open, collapsed: st.collapsed, x: st.x, y: st.y, w: st.w, h: st.h } }).catch(() => {}); }

  function build() {
    host = document.createElement('ezh-widget');
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483646';
    root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${css()}</style>
      <div class="box" role="dialog" aria-label="Ежедневник">
        <div class="hd"><img src="${ICON}" alt=""><span class="t">Ежедневник</span>
          <button data-a="full" title="Открыть полностью" aria-label="Открыть полностью">${ic.full}</button>
          <button data-a="min" title="Свернуть" aria-label="Свернуть">${ic.min}</button>
          <button data-a="close" title="Скрыть виджет (Alt+Shift+W)" aria-label="Скрыть виджет">${ic.close}</button></div>
        <div class="body"><div class="ph">Загрузка…</div></div><div class="rs" title="Изменить размер"></div>
      </div>
      <button class="bub" title="Ежедневник — нажмите, чтобы развернуть" aria-label="Развернуть ежедневник"><img src="${ICON}" alt=""><b></b></button>`;
    box = root.querySelector('.box'); bub = root.querySelector('.bub'); body = root.querySelector('.body');
    (document.body || document.documentElement).appendChild(host);
    root.querySelector('.hd').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'full') chrome.runtime.sendMessage({ type: 'openApp' }).catch(() => {});
      if (b.dataset.a === 'min') { st.collapsed = true; apply(); save(); }
      if (b.dataset.a === 'close') { st.open = false; apply(); save(); }
    });
    dragger(root.querySelector('.hd'), 'move');
    dragger(root.querySelector('.rs'), 'resize');
    dragger(bub, 'bubble');
    bub.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.collapsed = false; apply(); save(); } });
  }
  function restyle() { if (root) root.querySelector('style').textContent = css(); }

  function dragger(el, mode) {
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || (mode === 'move' && e.target.closest('button'))) return;
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, s0 = { ...st };
      let moved = false;
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      box.classList.add('drag');
      const mv = ev => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 4) return; moved = true;
        if (mode === 'resize') st = clampState({ ...s0, w: s0.w + dx, h: s0.h + dy });
        else st = clampState({ ...s0, x: s0.x + dx, y: s0.y + dy });
        place();
      };
      const up = () => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        box.classList.remove('drag');
        if (moved) save();
        else if (mode === 'bubble') { st.collapsed = false; apply(); save(); }
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  function place() {
    box.style.left = st.x + 'px'; box.style.top = st.y + 'px'; box.style.width = st.w + 'px'; box.style.height = st.h + 'px';
    bub.style.left = (st.x + st.w - BUB) + 'px'; bub.style.top = st.y + 'px';
  }
  function wantFrame() { return st.open && !st.collapsed && document.visibilityState === 'visible'; }
  function ensureFrame() {
    clearTimeout(unloadT);
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = APP; frame.title = 'Ежедневник';
    frame.allow = 'microphone; clipboard-write';
    frame.addEventListener('load', () => { const ph = body.querySelector('.ph'); if (ph) ph.remove(); });
    body.appendChild(frame);
  }
  function scheduleUnload() {
    clearTimeout(unloadT);
    unloadT = setTimeout(() => { if (!wantFrame() && frame) { frame.remove(); frame = null; if (!body.querySelector('.ph')) body.insertAdjacentHTML('afterbegin', '<div class="ph">Загрузка…</div>'); } }, 60000);
  }
  function apply() {
    if (!st.open) { if (host) { host.remove(); host = null; root = box = bub = body = frame = null; } return; }
    if (!host) build();
    st = clampState(st); place();
    box.hidden = st.collapsed; bub.hidden = !st.collapsed;
    bub.querySelector('b').textContent = badge;
    if (wantFrame()) ensureFrame(); else scheduleUnload();
  }

  chrome.storage.local.get(['widget', 'widgetTheme', 'widgetBadge']).then(r => {
    st = { ...DEF, ...(r.widget || {}) }; theme = r.widgetTheme || {}; badge = r.widgetBadge ? String(r.widgetBadge) : '';
    apply();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return;
    if (c.widgetTheme) { theme = c.widgetTheme.newValue || {}; restyle(); }
    if (c.widgetBadge) { badge = c.widgetBadge.newValue ? String(c.widgetBadge.newValue) : ''; if (bub) bub.querySelector('b').textContent = badge; }
    if (c.widget) { st = { ...DEF, ...(c.widget.newValue || {}) }; apply(); }
  });
  document.addEventListener('visibilitychange', () => { if (st.open) apply(); });
  addEventListener('resize', () => { if (host) { st = clampState(st); place(); } });
})();
