// ── Encryption ───────────────────────────────────────────────────────────────
// The same as the website's public/shared/crypto.js, which opens the links made
// here, so keep the two in step. K = K1 XOR K2: K1 goes in the link's fragment,
// K2 to the server, and neither half alone can decrypt.

// Loop-based base64 — avoids stack overflow from spread on large arrays
function toB64(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str);
}

function xor(a, b) {
  return a.map((byte, i) => byte ^ b[i]);
}

// SHA-256(K1), sent to the server instead of K1 itself. A hash can't be
// reversed, so the server can check a visitor holds K1 without ever seeing it.
async function hashK1(k1) {
  return toB64(new Uint8Array(await crypto.subtle.digest('SHA-256', k1)));
}

export async function encrypt(bytes) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const iv  = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  const rawKey     = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  const k1 = crypto.getRandomValues(new Uint8Array(32));
  return {
    ciphertext: toB64(new Uint8Array(ciphertext)),
    iv:         toB64(iv),
    k1:         toB64(k1),
    k2:         toB64(xor(rawKey, k1)),
    k1Hash:     await hashK1(k1),
  };
}
