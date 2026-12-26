// ── Generate a password ──────────────────────────────────────────────────────
import { byId, flash } from '../shared/page.js';
import { calcStrength, CHARS, generatePassword } from '../shared/password.js';

const slider = byId('length-slider');
const output = byId('gen-preview');

export const currentPassword = () => output.value;

function regenerate() {
  const kinds   = Object.keys(CHARS).filter(kind => byId(`opt-${kind}`).checked);
  const charset = kinds.map(kind => CHARS[kind]).join('') || CHARS.lower;
  output.value = generatePassword(Number(slider.value), charset);

  const { level, label } = calcStrength(output.value);
  byId('strength').dataset.level = level;
  byId('strength-text').textContent = label;
}

slider.addEventListener('input', () => {
  byId('length-value').textContent = slider.value;
  slider.style.setProperty('--fill', `${(slider.value - slider.min) / (slider.max - slider.min) * 100}%`);
  regenerate();
});
for (const kind of Object.keys(CHARS)) byId(`opt-${kind}`).addEventListener('change', regenerate);
byId('btn-regen').addEventListener('click', regenerate);

byId('btn-copy-pwd').addEventListener('click', async () => {
  await navigator.clipboard.writeText(output.value);
  flash(byId('btn-copy-pwd'), 'Copied!');
});

regenerate();
