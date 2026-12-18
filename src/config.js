// ── Shared extension config ──────────────────────────────────────────────────
// Constants and the settings reader shared across background.js, content.js,
// popup.js, and options.js. Loaded first everywhere (see manifest.json),
// so every other extension script can use these as plain globals.
/* exported BLINK_API_BASE, BLINK_MAX_SECRET_BYTES, BLINK_DEFAULT_TTL_HOURS, blinkGetSettings, blinkNormalizeServerUrl */
const BLINK_API_BASE        = 'https://blink.malto.icu'; // default server - overridable per-user, see serverUrl below
const BLINK_MAX_SECRET_BYTES = 10 * 1024; // mirrors server.js / app.js
const BLINK_DEFAULT_TTL_HOURS = 48;

// ── User settings (chrome.storage.sync) ─────────────────────────────────────
// Read by content.js (bubble on/off), background.js (context menu on/off,
// default expiry for both quick-create triggers), and written by options.js.
// serverUrl lets a self-hosted Blink instance be used instead of the default
// - see options.js for the chrome.permissions.request() flow that has to
// accompany changing it (the server's origin needs host permission, or every
// fetch to it gets blocked by CORS; blink.malto.icu is pre-granted below).
const BLINK_SETTINGS_DEFAULTS = {
  bubbleEnabled:      true,
  contextMenuEnabled: true,
  defaultExpiryHours: BLINK_DEFAULT_TTL_HOURS,
  serverUrl:          BLINK_API_BASE,
};

function blinkGetSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(BLINK_SETTINGS_DEFAULTS, (stored) => resolve(stored));
  });
}

// Trims and validates a user-supplied server URL, stripping any trailing
// slash so it composes cleanly with the `${url}/api/secret`-style template
// strings in crypto.js/popup.js. Throws a descriptive error rather than
// silently falling back - options.js shows that message inline.
function blinkNormalizeServerUrl(input) {
  const trimmed = (input || '').trim().replace(/\/+$/, '');
  if (!trimmed) return BLINK_API_BASE;
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('Enter a full URL, e.g. https://blink.yourdomain.com');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Server URL must start with http:// or https://');
  }
  return url.origin;
}
