// ── User settings ────────────────────────────────────────────────────────────
// Kept in chrome.storage.sync, written by the settings page. content.js can't
// import, so it reads `bubbleEnabled` itself.
export const DEFAULT_SERVER = 'https://blink.malto.icu';

const DEFAULTS = {
  bubbleEnabled:      true,
  contextMenuEnabled: true,
  defaultExpiryHours: 48,
  serverUrl:          DEFAULT_SERVER,
};

export function getSettings() {
  return chrome.storage.sync.get(DEFAULTS);
}

// The origin of a server address someone typed; the default for an empty one.
// Throws with a message to show next to the field.
export function normalizeServerUrl(input) {
  const typed = input.trim();
  if (!typed) return DEFAULT_SERVER;
  let url;
  try {
    url = new URL(typed);
  } catch {
    throw new Error('Enter a full URL, e.g. https://blink.yourdomain.com');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Server URL must start with http:// or https://');
  }
  return url.origin;
}
