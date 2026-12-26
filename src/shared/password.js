// ── Passwords ────────────────────────────────────────────────────────────────
// The same generator and strength levels as the website's create/generator.js.
export const CHARS = {
  upper:   'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower:   'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.?',
};

// Rejection sampling: a plain remainder would favor the first characters.
export function generatePassword(length, charset) {
  const maxVal = 256 - (256 % charset.length); // the largest multiple that fits in a byte
  let password = '';
  while (password.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 3))) {
      if (byte < maxVal && password.length < length) password += charset[byte % charset.length];
    }
  }
  return password;
}

const LEVELS = ['Weak', 'Fair', 'Good', 'Strong', 'Very Strong', 'Extreme'];

// Level 1 to 6: a point for each length reached and each kind of character.
export function calcStrength(password) {
  const lengths = [10, 16, 24].filter(length => password.length >= length);
  const kinds   = [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(kind => kind.test(password));
  const level   = Math.max(1, lengths.length + kinds.length - 1);
  return { level, label: LEVELS[level - 1] };
}
