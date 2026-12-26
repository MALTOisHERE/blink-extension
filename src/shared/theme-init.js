// ── Theme, before the first paint ────────────────────────────────────────────
// localStorage is synchronous, so the page never flashes in the wrong theme.
(() => {
  let theme = null;
  try { theme = localStorage.getItem('blink-ext-theme'); } catch {}
  document.documentElement.dataset.theme = theme || 'light';
})();
