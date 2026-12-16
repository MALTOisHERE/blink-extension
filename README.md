# Blink extension

Chrome/Edge/Firefox browser extension for [Blink](https://github.com/MALTOisHERE/onlyonce) - create view-once, end-to-end encrypted secret links without leaving the page you're on.

**[Get it on the Chrome Web Store](https://chromewebstore.google.com/detail/kllkcgnchmiaopmnaokioeajmdmfccgi)** - Firefox and Edge are planned (the manifest already carries a `browser_specific_settings.gecko` id for Firefox).

Same encryption model as the website: the secret is encrypted locally, in the extension's own JS, before anything leaves the browser. The extension talks directly to `blink.malto.icu`'s API (`host_permissions` in `manifest.json`) - it needs no server-side support beyond that.

## Features

- **Popup** - create a text or password-generator link from the toolbar icon
- **Right-click menu** - select text on any page -> "Send via Blink" -> link copied to your clipboard
- **Floating selection button** - a small button appears next to any text you select on a page; click it for the same one-click link
- **Options page** - toggle the right-click menu and the floating button independently, pick a default link expiry

## Project structure

```
blink-extension/
├── manifest.json        # Must stay at the repo root - Chrome requires it there for "Load unpacked"
├── src/
│   ├── config.js         # Shared constants (API base, max secret size, default expiry) and the
│   │                      # chrome.storage.sync settings reader. Loaded first everywhere.
│   ├── crypto.js         # AES-256-GCM encryption + the K1/K2 key split - same model as the
│   │                      # website, see onlyonce's GLOSSARY.md
│   ├── background.js    # Service worker: context menu entry, link creation, clipboard
│   ├── content.js       # Injects the floating button on text selection
│   ├── theme-init.js    # Applies the saved theme before first paint
│   ├── popup.html / popup.js / popup.css       # Toolbar popup (create + password-generator tabs)
│   └── options.html / options.js / options.css # Settings page (bubble/context-menu toggles, theme)
├── icons/
├── fonts/
└── package.json / .eslintrc.json / biome.json
```

## Developing locally

1. `chrome://extensions` -> enable **Developer mode** -> **Load unpacked** -> select this directory (not `src/` - `manifest.json` has to be the folder root).
2. Edit, then hit the reload icon on the extension's card to pick up changes (content scripts need the target tab refreshed too).
3. The extension points at the production API (`https://blink.malto.icu`) by default. To test against a local Blink server, change `BLINK_API_BASE` in `src/config.js` and add your dev origin to `host_permissions` in `manifest.json`.

## Relationship to the main repo

This extension used to live under `extension/` in the [`onlyonce`](https://github.com/MALTOisHERE/onlyonce) monorepo (full history preserved here via a subtree split) and is now versioned and released independently, since it ships on its own cadence through the Chrome Web Store rather than alongside the web app.

## License

AGPL-3.0-only, same as the main Blink repo - see [LICENSE](LICENSE).
