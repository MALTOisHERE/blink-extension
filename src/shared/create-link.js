// ── From text to a link ──────────────────────────────────────────────────────
// The one way the popup, the right-click menu and the bubble create a link.
import { encrypt } from './crypto.js';
import { getSettings } from './settings.js';

export const MAX_SECRET_BYTES = 10 * 1024; // the server's limit

// options: what POST /api/secret takes besides the encrypted text (expiresIn,
// views, passphrase, recipientEmail, notifyEmail). Without expiresIn, the
// default from the settings. Throws with a message to show.
export async function createLink(text, options = {}) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > MAX_SECRET_BYTES) throw new Error('Secret is too large. Maximum size is 10 KB.');

  const { serverUrl, defaultExpiryHours } = await getSettings();
  const { k1, ...encrypted } = await encrypt(bytes);
  const res = await fetch(`${serverUrl}/api/secret`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', 'X-Blink-Client': 'extension' },
    body:    JSON.stringify({ ...encrypted, expiresIn: defaultExpiryHours, ...options }),
  }).catch(() => { throw new Error('Could not reach the Blink server. Check your connection and try again.'); });

  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(answer.error || `Request failed (${res.status}).`);
  return `${serverUrl}/view/${answer.id}#${encodeURIComponent(k1)}`;
}
