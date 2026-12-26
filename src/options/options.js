// ── Settings page ────────────────────────────────────────────────────────────
import { byId, check, checkedValue, flash } from '../shared/page.js';
import { DEFAULT_SERVER, getSettings, normalizeServerUrl } from '../shared/settings.js';

const form   = byId('settings-form');
const status = byId('opt-status');

getSettings().then(({ bubbleEnabled, contextMenuEnabled, defaultExpiryHours, serverUrl }) => {
  byId('opt-bubble-enabled').checked      = bubbleEnabled;
  byId('opt-contextmenu-enabled').checked = contextMenuEnabled;
  // Empty means the default, which the placeholder shows.
  byId('opt-server-url').value = serverUrl === DEFAULT_SERVER ? '' : serverUrl;
  check('opt-expiry', defaultExpiryHours);
});

function showStatus(message) {
  status.textContent = message;
  status.classList.toggle('hidden', !message);
}

async function isReachable(serverUrl) {
  try {
    return (await fetch(`${serverUrl}/api/stats`, { headers: { 'X-Blink-Client': 'extension' } })).ok;
  } catch {
    return false;
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  showStatus('');
  const btnSave = byId('btn-save');
  btnSave.disabled = true;
  try {
    const serverUrl = normalizeServerUrl(byId('opt-server-url').value);
    // The browser only asks from within this click. It doesn't ask for the
    // default server, or for one that was allowed before.
    if (!await chrome.permissions.request({ origins: [`${serverUrl}/*`] })) {
      throw new Error('Permission to access that server was declined - the previous server is still in use.');
    }
    await chrome.storage.sync.set({
      bubbleEnabled:      byId('opt-bubble-enabled').checked,
      contextMenuEnabled: byId('opt-contextmenu-enabled').checked,
      defaultExpiryHours: checkedValue('opt-expiry'),
      serverUrl,
    });
    flash(btnSave, 'Saved');
    // It may only be down for a moment, so this warns after saving.
    if (!await isReachable(serverUrl)) showStatus('Saved, but that server could not be reached just now.');
  } catch (err) {
    showStatus(err.message);
  } finally {
    btnSave.disabled = false;
  }
});
