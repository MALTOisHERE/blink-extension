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

  // The button label only reflects busy state ("Saving…"); the outcome
  // (success, declined permission, unreachable server) goes in statusEl -
  // there are three different outcomes to distinguish now, too many to
  // fold back into a single flashed button label the way the old
  // toggle-only version did.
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

      // Best-effort only: a server that's briefly unreachable shouldn't
      // block saving its URL, just warn instead of silently claiming success.
      let reachable = true;
      try {
        const resp = await fetch(`${serverUrl}/api/stats`, { headers: { 'X-Blink-Client': 'extension' } });
        reachable = resp.ok;
      } catch {
        reachable = false;
      }
      showStatus(
        reachable ? 'Saved.' : 'Saved, but that server could not be reached just now.',
        reachable ? 'success' : 'error'
      );
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = 'Save';
    }
  });
})();
