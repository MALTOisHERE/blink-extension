// ── Toolbar popup ────────────────────────────────────────────────────────────
// The extension's toolbar popup: a "create a link" tab (text, with its own
// expiry picker) and a password-generator tab, both reusing crypto.js's
// encrypt-and-split logic directly rather than opening the website.
(() => {
  // ── Footer version ──────────────────────────────────────────────────────
  document.getElementById('ext-version').textContent = `v${chrome.runtime.getManifest().version}`;

  // ── Settings ─────────────────────────────────────────────────────────────
  document.getElementById('btn-settings').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Points "Use the website" at whatever server is actually configured,
  // not always blink.malto.icu (matters once options.js lets it be changed).
  blinkGetSettings().then(({ serverUrl }) => {
    document.getElementById('more-note-link').href = serverUrl;
  });

  // ── Theme toggle ─────────────────────────────────────────────────────────
  document.getElementById('btn-theme-toggle').addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('blink-ext-theme', next); } catch {}
  });

  // ── Tabs ─────────────────────────────────────────────────────────────────
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => { t.classList.remove('active'); });
      document.querySelectorAll('.panel').forEach(p => { p.classList.remove('active'); });
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    });
  });

  // ── Create link ──────────────────────────────────────────────────────────
  const secretInput  = document.getElementById('secret-input');
  const byteCounter  = document.getElementById('byte-counter');
  const btnCreate     = document.getElementById('btn-create');
  const createError   = document.getElementById('create-error');
  const resultBox      = document.getElementById('result');
  const linkOutput    = document.getElementById('link-output');

  secretInput.addEventListener('input', () => {
    const bytes = new TextEncoder().encode(secretInput.value).length;
    byteCounter.textContent = `${(bytes / 1024).toFixed(1)} / 10 KB`;
  });

  function showCreateError(msg) {
    createError.textContent = msg;
    createError.classList.remove('hidden');
  }
  function hideCreateError() {
    createError.classList.add('hidden');
  }

  const recipientInput = document.getElementById('recipient-email');
  const confirmBox     = document.getElementById('email-confirm-box');

  // A typo here would send the code to a stranger, so the address is shown once
  // more. Resolves to whether to go on.
  function confirmRecipient(email) {
    document.getElementById('confirm-email-target').textContent = email;
    confirmBox.classList.remove('hidden');
    btnCreate.classList.add('hidden');
    return new Promise(resolve => {
      const answer = value => {
        confirmBox.classList.add('hidden');
        btnCreate.classList.remove('hidden');
        resolve(value);
      };
      document.getElementById('btn-confirm-send').onclick = () => answer(true);
      document.getElementById('btn-cancel-send').onclick  = () => answer(false);
    });
  }

  btnCreate.addEventListener('click', async () => {
    const text = secretInput.value;
    if (!text.trim()) {
      showCreateError('Please enter a secret first.');
      return;
    }
    if (!recipientInput.reportValidity()) return;
    hideCreateError();
    resultBox.classList.add('hidden');
    const recipientEmail = recipientInput.value.trim();
    if (recipientEmail && !await confirmRecipient(recipientEmail)) return;
    btnCreate.disabled = true;
    btnCreate.textContent = 'Encrypting…';

    try {
      const options = { expiresIn: parseInt(document.querySelector('input[name="expiry"]:checked').value, 10) };
      if (recipientEmail) options.recipientEmail = recipientEmail;
      const { serverUrl } = await blinkGetSettings();
      const link = await blinkCreateLink(text, options, serverUrl);
      linkOutput.value = link;
      resultBox.classList.remove('hidden');
      secretInput.value = '';
      recipientInput.value = '';
      byteCounter.textContent = '0.0 / 10 KB';
    } catch (err) {
      showCreateError(err.message || 'Something went wrong. Please try again.');
    } finally {
      btnCreate.disabled = false;
      btnCreate.textContent = 'Encrypt & create link';
    }
  });

  document.getElementById('btn-copy-link').addEventListener('click', async () => {
    await navigator.clipboard.writeText(linkOutput.value);
    flashCopied('btn-copy-link');
  });

  function flashCopied(id) {
    const btn = document.getElementById(id);
    const original = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = original; }, 1200);
  }

  // ── Password generator ──────────────────────────────────────────────────
  const CHARS = {
    upper:   'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower:   'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: '!@#$%^&*()_+-=[]{}|;:,.?',
  };

  function buildCharset() {
    let cs = '';
    if (document.getElementById('opt-upper').checked)   cs += CHARS.upper;
    if (document.getElementById('opt-lower').checked)   cs += CHARS.lower;
    if (document.getElementById('opt-numbers').checked) cs += CHARS.numbers;
    if (document.getElementById('opt-symbols').checked) cs += CHARS.symbols;
    return cs || CHARS.lower;
  }

  function calcStrength(pwd) {
    let score = 0;
    if (pwd.length >= 10) score++;
    if (pwd.length >= 16) score++;
    if (pwd.length >= 24) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (score <= 2) return { label: 'Weak',        pct: '20%',  color: '#ef4444' };
    if (score <= 3) return { label: 'Fair',        pct: '45%',  color: '#F5A623' };
    if (score <= 4) return { label: 'Good',        pct: '68%',  color: '#61cf5a' };
    if (score <= 5) return { label: 'Strong',      pct: '85%',  color: '#61cf5a' };
    return                 { label: 'Very Strong', pct: '100%', color: '#00D4AA' };
  }

  const lengthSlider = document.getElementById('length-slider');
  const lengthValue  = document.getElementById('length-value');
  const genPreview   = document.getElementById('gen-preview');
  const strengthFill  = document.getElementById('strength-fill');
  const strengthLabel = document.getElementById('strength-label');

  function regenerate() {
    const length  = parseInt(lengthSlider.value, 10);
    const charset = buildCharset();
    const pwd     = blinkGeneratePassword(length, charset);
    genPreview.value = pwd;
    const { label, pct, color } = calcStrength(pwd);
    strengthFill.style.width = pct;
    strengthFill.style.background = color;
    strengthLabel.textContent = label;
  }

  lengthSlider.addEventListener('input', () => {
    lengthValue.textContent = lengthSlider.value;
    regenerate();
  });
  ['opt-upper', 'opt-lower', 'opt-numbers', 'opt-symbols'].forEach(id => {
    document.getElementById(id).addEventListener('change', regenerate);
  });
  document.getElementById('btn-regen').addEventListener('click', regenerate);

  document.getElementById('btn-copy-pwd').addEventListener('click', async () => {
    if (!genPreview.value) return;
    await navigator.clipboard.writeText(genPreview.value);
    flashCopied('btn-copy-pwd');
  });

  document.getElementById('btn-use-as-secret').addEventListener('click', () => {
    if (!genPreview.value) return;
    secretInput.value = genPreview.value;
    secretInput.dispatchEvent(new Event('input'));
    document.querySelector('.tab[data-tab="create"]').click();
    secretInput.focus();
  });

  regenerate();
})();
