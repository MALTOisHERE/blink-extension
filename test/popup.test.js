'use strict';

// ── The toolbar popup ────────────────────────────────────────────────────────
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { CHROME, openLink, startExtension, startServer } = require('./helpers');

describe('Popup', { skip: !CHROME && !process.env.CI && 'needs Chrome' }, () => {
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

  const openPopup = () => extension.open('src/popup.html');
  const linkOf = async (page) => {
    await page.waitForSelector('#result:not(.hidden)');
    return page.$eval('#link-output', el => el.value);
  };

  test('creates a link that opens to the secret', async () => {
    const page = await openPopup();
    await page.type('#secret-input', 'héllo 🔑');
    await page.click('#btn-create');
    assert.equal(openLink(await linkOf(page), server.created), 'héllo 🔑');
    assert.equal(server.created.at(-1).client, 'extension');
  });

  test('locks the link to the recipient, once the address is confirmed', async () => {
    const page = await openPopup();
    await page.type('#secret-input', 'for Sam only');
    await page.type('#recipient-email', 'sam@example.com');
    const before = server.created.length;
    await page.click('#btn-create');
    await page.waitForSelector('#email-confirm-box:not(.hidden)');
    assert.equal(await page.$eval('#confirm-email-target', el => el.textContent), 'sam@example.com');
    assert.equal(server.created.length, before, 'nothing is sent before confirming');

    await page.click('#btn-cancel-send');
    await page.waitForSelector('#email-confirm-box.hidden');
    assert.equal(server.created.length, before);

    await page.click('#btn-create');
    await page.click('#btn-confirm-send');
    assert.equal(openLink(await linkOf(page), server.created), 'for Sam only');
    assert.equal(server.created.at(-1).recipientEmail, 'sam@example.com');
  });

  test('no page raised an error', () => {
    assert.deepEqual(extension.errors, []);
  });
});
