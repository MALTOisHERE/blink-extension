// ── Background service worker ────────────────────────────────────────────────
// The right-click "Send via Blink" menu, and the links the bubble (content.js)
// asks for. Each copies its link in its own way, see copyToTab().
import { createLink } from './shared/create-link.js';
import { getSettings } from './shared/settings.js';

const MENU_ID = 'blink-send-selection';

async function syncContextMenu() {
  const { contextMenuEnabled } = await getSettings();
  await chrome.contextMenus.removeAll();
  if (contextMenuEnabled) {
    chrome.contextMenus.create({ id: MENU_ID, title: 'Send via Blink', contexts: ['selection'] });
  }
}
chrome.runtime.onInstalled.addListener(syncContextMenu);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.contextMenuEnabled) syncContextMenu();
});

function notify(title, message) {
  chrome.notifications.create({ type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon-128.png'), title, message });
}

// Runs in the page, which a click in the context menu gives access to
// (activeTab). A click on the bubble doesn't, so content.js copies by itself.
async function copyToTab(tabId, text) {
  await chrome.scripting.executeScript({
    target: { tabId },
    func:   value => navigator.clipboard.writeText(value),
    args:   [text],
  });
}

async function createFromSelection(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) throw new Error('No text selected.');
  return createLink(trimmed);
}

// Both listeners hand the browser something to wait for (a promise, `true`), or
// it could stop this worker before the link is there.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  try {
    const link = await createFromSelection(info.selectionText);
    if (tab?.id) await copyToTab(tab.id, link);
    notify('Blink link ready', 'Copied to clipboard, view once, then gone.');
  } catch (err) {
    notify('Blink failed', err.message);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'blink-create-from-selection') return;
  createFromSelection(message.text).then(
    link => sendResponse({ ok: true, link }),
    err  => sendResponse({ ok: false, error: err.message }),
  );
  return true;
});
