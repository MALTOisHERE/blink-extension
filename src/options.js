// ── Options page ─────────────────────────────────────────────────────────────
// The extension's settings page: toggling the floating bubble and the
// right-click menu, picking a default link expiry, and pointing the
// extension at a self-hosted server. Reads/writes the same
// chrome.storage.sync settings object defined in config.js.
(() => {
  document.getElementById('ext-version').textContent = `v${chrome.runtime.getManifest().version}`;

  const bubbleEl      = document.getElementById('opt-bubble-enabled');
  const contextMenuEl = document.getElementById('opt-contextmenu-enabled');
  const serverUrlEl   = document.getElementById('opt-server-url');
  const btnSave       = document.getElementById('btn-save');
  const statusEl      = document.getElementById('opt-status');

  blinkGetSettings().then((s) => {
    bubbleEl.checked      = s.bubbleEnabled;
    contextMenuEl.checked = s.contextMenuEnabled;
    // Blank input = "using the default" (placeholder shows it); only a
    // genuinely custom server shows up as actual input text.
    serverUrlEl.value = s.serverUrl === BLINK_API_BASE ? '' : s.serverUrl;
    const match = document.querySelector(`input[name="opt-expiry"][value="${s.defaultExpiryHours}"]`);
    if (match) match.checked = true;
  });

  function showStatus(message, kind) {
    statusEl.textContent = message;
    statusEl.className = `hint opt-status ${kind}`;
  }
  function hideStatus() {
    statusEl.className = 'hint opt-status hidden';
  }

  // Same pattern as popup.js's flashCopied(): a plain save is confirmed by
  // the button's own label, not a separate line of text. statusEl is kept
  // only for outcomes that need a real sentence and can't fit in a button
  // (permission declined, server unreachable).
  const SAVED_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  let saveFlashTimer = null;
  function flashSaved() {
    clearTimeout(saveFlashTimer);
    btnSave.innerHTML = SAVED_ICON;
    btnSave.setAttribute('aria-label', 'Saved');
    btnSave.classList.add('saved');
    saveFlashTimer = setTimeout(() => {
      btnSave.textContent = 'Save';
      btnSave.removeAttribute('aria-label');
      btnSave.classList.remove('saved');
    }, 1500);
  }

  btnSave.addEventListener('click', async () => {
    hideStatus();

    let serverUrl;
    try {
      serverUrl = blinkNormalizeServerUrl(serverUrlEl.value);
    } catch (err) {
      showStatus(err.message, 'error');
      return;
    }

    btnSave.disabled = true;
    btnSave.textContent = 'Saving…';
    let saved = false;
    try {
      // Must happen inside this click handler (user-gesture requirement) and
      // before every save, even for the default - an already-granted origin
      // (blink.malto.icu, via manifest host_permissions) resolves instantly
      // with no prompt, so this is never wasted work for the common case.
      const granted = await chrome.permissions.request({ origins: [`${serverUrl}/*`] });
      if (!granted) {
        showStatus('Permission to access that server was declined - the previous server is still in use.', 'error');
        return;
      }

      const checkedExpiry = document.querySelector('input[name="opt-expiry"]:checked');
      await new Promise((resolve) => {
        chrome.storage.sync.set({
          bubbleEnabled:      bubbleEl.checked,
          contextMenuEnabled: contextMenuEl.checked,
          defaultExpiryHours: parseInt(checkedExpiry?.value || '48', 10),
          serverUrl,
        }, resolve);
      });
      saved = true;

      // Best-effort only: a server that's briefly unreachable shouldn't
      // block saving its URL, just warn instead of silently claiming success.
      let reachable = true;
      try {
        const resp = await fetch(`${serverUrl}/api/stats`, { headers: { 'X-Blink-Client': 'extension' } });
        reachable = resp.ok;
      } catch {
        reachable = false;
      }
      if (!reachable) {
        showStatus('Saved, but that server could not be reached just now.', 'error');
      }
    } finally {
      btnSave.disabled = false;
      if (saved) flashSaved();
      else btnSave.textContent = 'Save';
    }
  });
})();
