'use strict';

// ── The settings page, and the bubble next to selected text ──────────────────
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { CHROME, openLink, startExtension, startServer } = require('./helpers');

describe('Settings and bubble', { skip: !CHROME && !process.env.CI && 'needs Chrome' }, () => {
  let server, extension;

  before(async () => {
    server = await startServer();
    extension = await startExtension();
    await extension.setSettings({ serverUrl: server.url });
  });
  after(async () => {
    await extension?.browser.close();
    server?.close();
  });

  // Selects the page's text and gives back the middle of the bubble. Its shadow
  // root is closed, so tests can only click where it is, like a person does.
  async function selectText() {
    const page = await extension.browser.newPage();
    page.setDefaultTimeout(8000);
    await extension.browser.defaultBrowserContext().overridePermissions(server.url, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
    await page.goto(`${server.url}/page`);
    await page.bringToFront();
    const spot = await page.evaluate(() => {
      const text = document.getElementById('text').firstChild;
      getSelection().selectAllChildren(text.parentNode);
      const range = document.createRange();
      range.selectNodeContents(text);
      const { right, top } = range.getBoundingClientRect();
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      return { x: right - 17, y: top - 25 };
    });
    await new Promise(resolve => { setTimeout(resolve, 600); });
    return { page, spot };
  }

  test('the bubble copies a link to the selected text', async () => {
    const { page, spot } = await selectText();
    await page.mouse.click(spot.x, spot.y);
    const link = await page.waitForFunction(async () => {
      const text = await navigator.clipboard.readText();
      return text.includes('/view/') && text;
    }, { polling: 200 }).then(handle => handle.jsonValue());
    assert.equal(openLink(link, server.created), 'a secret on a page');
    assert.equal(server.created.at(-1).expiresIn, 48);
  });

  test('settings are saved, and turn the bubble off', async () => {
    const page = await extension.open('src/options/options.html');
    await page.waitForFunction(url => document.getElementById('opt-server-url').value === url, {}, server.url);
    await page.click('#opt-server-url', { count: 3 });
    await page.keyboard.press('Backspace');
    await page.click('#opt-bubble-enabled');
    await page.click('.pill:has([value="6"])');
    await page.click('#btn-save');
    await page.waitForSelector('#btn-save .hidden, #btn-save.flashing');
    const saved = await page.evaluate(() => chrome.storage.sync.get());
    assert.deepEqual(saved, { bubbleEnabled: false, contextMenuEnabled: true, defaultExpiryHours: 6, serverUrl: 'https://blink.malto.icu' });

    const { page: site } = await selectText();
    assert.equal(await site.evaluate(() => document.documentElement.lastElementChild.tagName), 'BODY');
  });

  test('settings refuse an address that is not a website', async () => {
    const page = await extension.open('src/options/options.html');
    await page.type('#opt-server-url', 'ftp://example.com');
    await page.click('#btn-save');
    await page.waitForSelector('#opt-status:not(.hidden)');
    assert.equal(await page.$eval('#opt-status', el => el.textContent), 'Server URL must start with http:// or https://');
  });

  test('no page raised an error', () => {
    assert.deepEqual(extension.errors, []);
  });
});
