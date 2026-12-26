'use strict';

// ── What the tests share ─────────────────────────────────────────────────────
// The real extension in a real Chrome, talking to a stand-in Blink server that
// keeps what it is sent, so a test can check it and decrypt it like the page
// that opens the link does.
const crypto    = require('node:crypto');
const fs        = require('node:fs');
const http      = require('node:http');
const path      = require('node:path');
const puppeteer = require('puppeteer-core');

const ROOT = path.join(__dirname, '..');

const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find(file => file && fs.existsSync(file));

// `refuse` makes the next create requests fail with that status and message.
async function startServer() {
  const created = [];
  const server = { created, refuse: null };
  const listener = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      // The real one is reached through a host permission, which a test can't
      // grant without a person clicking the browser's prompt.
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
      const answer = (status, json) => {
        res.writeHead(status, { ...cors, 'Content-Type': 'application/json' });
        res.end(JSON.stringify(json));
      };
      if (req.method === 'OPTIONS') { answer(200, {}); return; }
      if (req.url === '/page') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<p id="text" style="margin:80px">a secret on a page</p>');
        return;
      }
      if (req.method !== 'POST') { answer(404, {}); return; }
      if (server.refuse) { answer(server.refuse.status, { error: server.refuse.error }); return; }
      const id = crypto.randomUUID();
      created.push({ id, client: req.headers['x-blink-client'], ...JSON.parse(body) });
      answer(201, { id });
    });
  });
  await new Promise(resolve => { listener.listen(0, '127.0.0.1', resolve); });
  server.url   = `http://127.0.0.1:${listener.address().port}`;
  server.close = () => { listener.closeAllConnections(); listener.close(); };
  return server;
}

// K = K1 XOR K2, with K1 from the link and K2 from what the server was sent.
function openLink(link, created) {
  const url    = new URL(link);
  const secret = created.find(({ id }) => url.pathname === `/view/${id}`);
  const k1  = Buffer.from(decodeURIComponent(url.hash.slice(1)), 'base64');
  const k2  = Buffer.from(secret.k2, 'base64');
  const ct  = Buffer.from(secret.ciphertext, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', k1.map((byte, i) => byte ^ k2[i]), Buffer.from(secret.iv, 'base64'));
  decipher.setAuthTag(ct.subarray(-16));
  return Buffer.concat([decipher.update(ct.subarray(0, -16)), decipher.final()]).toString();
}

async function startExtension() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    pipe: true,
    enableExtensions: [ROOT],
    args: process.env.CI ? ['--no-sandbox'] : [],
  });
  const worker = await browser.waitForTarget(target => target.type() === 'service_worker');
  const origin = `chrome-extension://${new URL(worker.url()).host}`;
  const errors = [];

  async function open(file) {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', err => errors.push(err.message));
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(`${origin}/${file}`);
    return page;
  }

  async function setSettings(settings) {
    await (await worker.worker()).evaluate(values => chrome.storage.sync.set(values), settings);
  }

  return { browser, origin, errors, open, setSettings };
}

module.exports = { CHROME, ROOT, openLink, startExtension, startServer };
