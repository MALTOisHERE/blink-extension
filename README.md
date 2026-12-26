<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img alt="Blink extension" src="assets/logo-light.svg" width="180">
  </picture>
</h1>

Browser extension for [Blink](https://github.com/MALTOisHERE/blink) - create view-once, end-to-end encrypted secret links without leaving the page you're on.

**[Get it on the Chrome Web Store](https://chromewebstore.google.com/detail/kllkcgnchmiaopmnaokioeajmdmfccgi)** - Edge and Firefox are planned.

![The Blink popup: writing a secret, and the finished link](assets/store-screenshot.png)

Same encryption model as the website: the secret is encrypted locally, in the extension's own JS, before anything leaves the browser. It talks directly to a Blink server's API - `blink.malto.icu` by default, or any self-hosted instance, see **Self-hosted servers** below.

## Features

- **Popup** - create a link from a text (up to 10 KB) or a generated password. For each link you can choose:
  - when it expires: 1, 6, 24 or 48 hours, or 7 days
  - the recipient's email address: they must enter a code sent to it. You confirm the address first, so a typo doesn't lock them out
  - a passphrase, which you share separately
  - how many times it can be viewed: 1, 3 or 5
  - an address to email when it's viewed
- **Password generator** - 8 to 64 characters, with a strength meter
- **Right-click menu** - select text on any page -> "Send via Blink" -> link copied to your clipboard
- **Floating selection button** - a small button appears next to any text you select on a page; click it for the same one-click link
- **Settings page** - turn the right-click menu and the floating button on or off, pick the default expiry, use your own server
- **Light and dark** - switch in the popup or on the settings page

Links from the right-click menu and the floating button can be viewed once and use the default expiry. To share a file, use the [website](https://blink.malto.icu) or the [CLI](https://github.com/MALTOisHERE/blink-cli).

## Permissions

| Permission | Why |
|---|---|
| Access to all websites | To show the floating button next to the text you select. The extension reads only the selection, and sends it, encrypted, only when you click |
| `contextMenus`, `notifications` | The right-click menu, and the message when its link is ready |
| `scripting`, `activeTab` | To copy that link to your clipboard |
| `storage` | To keep your settings. Secrets and links are never stored |
| Access to `blink.malto.icu`, or the server you choose | To create the links |

## Self-hosted servers

The settings page (toolbar popup -> gear icon, or `chrome://extensions` -> Details -> Extension options) has a **Server** field. Leave it blank to use `blink.malto.icu`; enter your own [self-hosted Blink](https://github.com/MALTOisHERE/blink#self-hosting) instance's URL (e.g. `https://blink.yourdomain.com`) and Save.

Saving requests that origin as a Chrome permission (`optional_host_permissions` in `manifest.json`, requested at runtime via `chrome.permissions.request` - the only way to grant an unknown domain, since the server itself sets no CORS headers and relies on the extension having host permission instead). Accept the prompt, and every link the popup/context-menu/floating-button create from then on is created on that server instead.

## Project structure

```
blink-extension/
├── manifest.json        # Must stay at the repo root - Chrome requires it there for "Load unpacked"
├── src/
│   ├── background.js    # Service worker: the right-click menu, and links for the bubble
│   ├── content.js       # The bubble next to selected text. A plain script: content scripts can't import
│   ├── popup/           # The toolbar popup: popup.js (tabs), create.js (the form), generator.js (passwords)
│   ├── options/         # The settings page
│   ├── shared/          # create-link.js (the one way to create a link), crypto.js, password.js,
│   │                     # settings.js, page.js (what both pages share), theme-init.js
│   └── css/             # tokens.css (colors and sizes), controls.css (buttons, fields), one file per page
├── test/                # Runs the real extension in Chrome against a stand-in server
├── icons/
├── assets/              # The Chrome Web Store screenshot (1280x800) and this page's logo. Not in the packaged extension
└── package.json / eslint.config.js / biome.json
```

`src/shared/crypto.js`, `src/shared/password.js` and `src/css/tokens.css` follow the website's own files, so a change there usually belongs here too.

## Developing locally

1. `chrome://extensions` -> enable **Developer mode** -> **Load unpacked** -> select this directory (not `src/` - `manifest.json` has to be the folder root).
2. Edit, then hit the reload icon on the extension's card to pick up changes (content scripts need the target tab refreshed too).
3. To test against a local Blink server instead of production, set it from the settings page's **Server** field (e.g. `http://localhost:3000`) - no manifest/code edits needed, see **Self-hosted servers** above.
4. `npm run lint` and `npm test` before a pull request. The tests need Chrome; set `CHROME_PATH` if it isn't found.

## CI/CD

- **`ci.yml`**: runs automatically on every push/PR to `main` (install, lint, tests, `npm audit --audit-level=high`).
- **`release.yml`**: manual only. Actions tab -> "Release" -> "Run workflow" -> pick `patch`/`minor`/`major`. Runs lint and tests first, bumps `package.json` and `manifest.json` to the same version, commits, tags (`vX.Y.Z`), zips the extension (`manifest.json`, `src/`, `icons/`), and publishes a GitHub Release with that zip attached and auto-generated notes. It does not publish to the Chrome Web Store - download the zip from the release and upload it in the [developer dashboard](https://chrome.google.com/webstore/devconsole) to ship an update there.

## License

AGPL-3.0-only, same as the main Blink repo - see [LICENSE](LICENSE).
