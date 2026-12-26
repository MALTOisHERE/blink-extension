// ── What the popup and the settings page share ───────────────────────────────
export const byId = id => document.getElementById(id);

byId('ext-version').textContent = `v${chrome.runtime.getManifest().version}`;

byId('btn-theme-toggle').addEventListener('click', () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('blink-ext-theme', root.dataset.theme); } catch {}
});

// The outline of the chosen pill travels between them. They differ in width, so
// this measures them; controls.css does the moving.
for (const group of document.querySelectorAll('.pills')) {
  const place = () => {
    const pill = group.querySelector('input:checked')?.closest('.pill');
    if (!pill) return;
    group.style.setProperty('--selected-x', `${pill.offsetLeft}px`);
    group.style.setProperty('--selected-w', `${pill.offsetWidth}px`);
  };
  group.addEventListener('change', place);
  // Also runs once at the start, and when "More options" opens.
  new ResizeObserver(place).observe(group);
}

export function checkedValue(name) {
  return Number(document.querySelector(`input[name="${name}"]:checked`).value);
}

export function check(name, value) {
  const input = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (!input) return;
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

// Shows a short answer on the button itself, then its own label again.
export function flash(btn, text) {
  const label = btn.querySelector('span');
  if (!btn.classList.contains('flashing')) label.dataset.label = label.textContent;
  btn.classList.add('flashing');
  label.textContent = text;
  clearTimeout(btn.flashTimer);
  btn.flashTimer = setTimeout(() => {
    btn.classList.remove('flashing');
    label.textContent = label.dataset.label;
  }, 1500);
}
