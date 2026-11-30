// Применяет сохранённое оформление до отрисовки страницы, чтобы не было мигания.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('planner.theme') || '{}'), r = document.documentElement;
    if (t.pal) r.setAttribute('data-pal', t.pal);
    if (t.mode && t.mode !== 'auto') r.setAttribute('data-mode', t.mode);
  } catch (e) { /* ignore */ }
})();
