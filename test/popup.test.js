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

  const openPopup = () => extension.open('src/popup/popup.html');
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

  test('sends every option, and starts again from the defaults', async () => {
    const page = await openPopup();
    await page.type('#secret-input', 'with options');
    await page.click('summary');
    await page.type('#passphrase-input', 'open sesame');
    await page.type('#notify-email', 'me@example.com');
    await page.click('.pill:has(input[name="views"][value="3"])');
    await page.click('.pill:has(input[name="expiry"][value="168"])');
    await page.click('#btn-create');
    assert.equal(openLink(await linkOf(page), server.created), 'with options');
    const { expiresIn, views, passphrase, notifyEmail, recipientEmail } = server.created.at(-1);
    assert.deepEqual({ expiresIn, views, passphrase, notifyEmail, recipientEmail },
      { expiresIn: 168, views: 3, passphrase: 'open sesame', notifyEmail: 'me@example.com', recipientEmail: undefined });
    assert.equal(await page.$eval('#result-note', el => el.textContent), 'Can be viewed 3 times · Expires after 7 days if unopened');

    await page.click('#btn-another');
    await page.waitForFunction(() => document.querySelector('[name="expiry"]:checked').value === '48');
    assert.equal(await page.$eval('[name="views"]:checked', el => el.value), '1');
    assert.equal(await page.$eval('#passphrase-input', el => el.value), '');
  });

  test('does not send a passphrase that is too short', async () => {
    const page = await openPopup();
    await page.type('#secret-input', 'x');
    await page.click('summary');
    await page.type('#passphrase-input', 'abc');
    await page.click('summary');
    const before = server.created.length;
    await page.click('#btn-create');
    await page.waitForSelector('#more-options[open]');
    assert.equal(server.created.length, before);
  });

  test('shows why the server refused, and keeps the secret', async () => {
    const page = await openPopup();
    server.refuse = { status: 429, error: 'Too many requests.' };
    await page.type('#secret-input', 'keep me');
    await page.click('#btn-create');
    await page.waitForSelector('#create-error:not(.hidden)');
    server.refuse = null;
    assert.equal(await page.$eval('#create-error', el => el.textContent), 'Too many requests.');
    assert.equal(await page.$eval('#secret-input', el => el.value), 'keep me');
  });

  test('a generated password can become the secret', async () => {
    const page = await openPopup();
    await page.click('[data-tab="password"]');
    await page.click('.check-label:has(#opt-symbols)');
    const password = await page.$eval('#gen-preview', el => el.value);
    assert.equal(password.length, 20);
    await page.click('#btn-use-as-secret');
    await page.click('#btn-create');
    assert.equal(openLink(await linkOf(page), server.created), password);
  });

  test('loads nothing from another site', async () => {
    const page = await extension.browser.newPage();
    const requests = [];
    page.on('request', request => requests.push(request.url()));
    await page.goto(`${extension.origin}/src/popup/popup.html`, { waitUntil: 'networkidle0' });
    assert.ok(requests.length > 5);
    assert.deepEqual(requests.filter(url => !url.startsWith(extension.origin)), []);
  });

  test('no page raised an error', () => {
    assert.deepEqual(extension.errors, []);
  });
});
