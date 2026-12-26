// ── Create a link ────────────────────────────────────────────────────────────
// One of three steps shows at a time: the form, a last look at the recipient's
// address, and the finished link.
import { createLink, MAX_SECRET_BYTES } from '../shared/create-link.js';
import { byId, check, checkedValue, flash } from '../shared/page.js';
import { getSettings } from '../shared/settings.js';

const form        = byId('create-form');
const secretInput = byId('secret-input');
const btnCreate   = byId('btn-create');
const errorText   = byId('create-error');
const STEPS       = [form, byId('email-confirm-box'), byId('result')];

function showStep(step) {
  for (const other of STEPS) other.classList.toggle('hidden', other !== step);
}

function showError(message) {
  errorText.textContent = message;
  errorText.classList.toggle('hidden', !message);
}

function countBytes() {
  const bytes   = new TextEncoder().encode(secretInput.value).length;
  const counter = byId('byte-counter');
  counter.textContent = `${(bytes / 1024).toFixed(1)} / 10 KB`;
  counter.classList.toggle('warn',   bytes > MAX_SECRET_BYTES * 0.8);
  counter.classList.toggle('danger', bytes >= MAX_SECRET_BYTES);
}
secretInput.addEventListener('input', countBytes);

export function useAsSecret(text) {
  showStep(form);
  secretInput.value = text;
  countBytes();
  secretInput.focus();
}

// As the API takes them; the ones left empty are left out.
function readOptions() {
  const options = { expiresIn: checkedValue('expiry'), views: checkedValue('views') };
  const fields  = { recipientEmail: 'recipient-email', passphrase: 'passphrase-input', notifyEmail: 'notify-email' };
  for (const [option, id] of Object.entries(fields)) {
    if (byId(id).value) options[option] = byId(id).value;
  }
  return options;
}

// A typo here would send the code to a stranger, so the address is shown once
// more. Resolves to whether to go on.
function confirmRecipient(email) {
  byId('confirm-email-target').textContent = email;
  showStep(byId('email-confirm-box'));
  return new Promise(resolve => {
    byId('btn-confirm-send').onclick = () => resolve(true);
    byId('btn-cancel-send').onclick  = () => resolve(false);
  });
}

const EXPIRY_LABELS = { 1: '1 hour', 168: '7 days' };

function showResult(link, { expiresIn, views }) {
  const viewsLabel = views === 1 ? 'View once only' : `Can be viewed ${views} times`;
  byId('link-output').value = link;
  byId('result-note').textContent = `${viewsLabel} · Expires after ${EXPIRY_LABELS[expiresIn] ?? `${expiresIn} hours`} if unopened`;
  form.reset();
  showDefaults();
  countBytes();
  byId('more-options').open = false;
  showStep(byId('result'));
  byId('btn-copy-link').focus();
}

// The browser can't point at a field that is folded away.
function isValid() {
  if (form.checkValidity()) return true;
  byId('more-options').open = true;
  form.reportValidity();
  return false;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  if (!secretInput.value.trim()) { showError('Please enter a secret first.'); return; }
  if (!isValid()) return;

  const options = readOptions();
  if (options.recipientEmail && !await confirmRecipient(options.recipientEmail)) { showStep(form); return; }

  showStep(form);
  btnCreate.disabled = true;
  btnCreate.querySelector('span').textContent = 'Encrypting…';
  try {
    showResult(await createLink(secretInput.value, options), options);
  } catch (err) {
    showError(err.message);
  } finally {
    btnCreate.disabled = false;
    btnCreate.querySelector('span').textContent = 'Encrypt & create link';
  }
});

byId('btn-copy-link').addEventListener('click', async () => {
  await navigator.clipboard.writeText(byId('link-output').value);
  flash(byId('btn-copy-link'), 'Copied!');
});
byId('btn-another').addEventListener('click', () => { showStep(form); secretInput.focus(); });

byId('passphrase-toggle').addEventListener('click', (e) => {
  const input = byId('passphrase-input');
  const show  = input.type === 'password';
  input.type  = show ? 'text' : 'password';
  e.currentTarget.setAttribute('aria-pressed', String(show));
  e.currentTarget.setAttribute('aria-label', show ? 'Hide passphrase' : 'Show passphrase');
});

async function showDefaults() {
  check('views', 1);
  check('expiry', (await getSettings()).defaultExpiryHours);
}
showDefaults();
