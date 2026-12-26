// ── The bubble next to selected text (content script) ───────────────────────
// A faster alternative to the right-click "Send via Blink". Runs on every page,
// so it keeps to itself: a closed shadow root keeps the page's CSS out and ours
// in, and the page is only read for its selection. It is a plain script because
// content scripts can't import.
(() => {
  const STYLE = `
    .btn {
      position: fixed;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 34px;
      height: 34px;
      padding: 0;
      border: 1px solid rgba(255,255,255,.16);
      border-radius: 999px;
      background: #111;
      color: #fff;
      box-shadow: 0 6px 20px rgba(0,0,0,.28);
      font: 400 13px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      letter-spacing: -.01em;
      white-space: nowrap;
      cursor: pointer;
      animation: pop .35s cubic-bezier(.34,1.56,.64,1);
      transition: transform .3s cubic-bezier(.34,1.56,.64,1);
    }
    .btn:hover { transform: scale(1.08); }
    .btn:focus-visible { outline: 2px solid #61cf5a; outline-offset: 2px; }
    .btn.busy, .btn.done, .btn.failed { width: auto; padding: 0 16px 0 11px; transform: none; }
    .btn.busy { cursor: wait; }
    .btn.done { background: #61cf5a; color: #000; }
    .btn.failed { background: #d92d2d; }
    svg { flex-shrink: 0; width: 20px; height: 20px; fill: currentColor; }
    .eye { fill: #61cf5a; }
    .done .eye, .failed .eye { fill: currentColor; }
    .busy svg { animation: pulse .8s ease-in-out infinite alternate; }
    .label { display: none; }
    .busy .label, .done .label, .failed .label { display: inline; }
    @keyframes pop { from { opacity: 0; transform: scale(.4); } }
    @keyframes pulse { to { opacity: .35; } }
    @media (prefers-reduced-motion: reduce) { .btn, svg { animation: none !important; transition: none; } }
  `;
  const LOGO = {
    b:   'M 280 46 C 275 49, 269 52, 267 53 C 264 55, 255 60, 247 65 C 238 70, 227 76, 223 79 C 219 81, 208 87, 200 92 C 175 106, 172 108, 170 115 L 167 120 167 210 C 167 259, 167 311, 167 325 L 168 351 174 347 C 244 312, 329 293, 404 295 C 442 296, 467 300, 499 311 C 521 318, 559 338, 570 349 C 572 351, 576 354, 579 355 C 592 363, 611 375, 622 385 C 642 401, 673 435, 670 437 C 670 437, 664 437, 657 436 C 630 433, 603 436, 598 444 C 597 445, 596 450, 596 456 C 589 509, 549 557, 495 575 C 442 593, 383 582, 343 549 C 308 520, 291 482, 292 435 C 292 415, 292 416, 281 420 C 255 430, 215 454, 188 474 C 171 487, 171 487, 175 502 C 198 600, 275 669, 384 688 C 408 692, 457 694, 478 691 C 591 675, 674 605, 700 505 C 706 482, 707 473, 707 446 C 707 414, 704 396, 693 364 C 673 300, 619 242, 556 214 C 515 196, 489 190, 446 190 C 393 190, 348 202, 301 229 C 297 231, 294 232, 293 232 C 292 232, 292 214, 292 138 C 291 61, 291 44, 290 43 C 289 42, 287 42, 280 46',
    eye: 'M 357 296 C 261 304, 170 339, 95 397 C 14 459, -5 529, 40 583 C 43 587, 45 590, 46 590 C 47 591, 52 596, 57 601 C 82 622, 120 642, 160 654 C 172 658, 179 660, 201 664 C 217 668, 235 670, 232 668 C 232 668, 227 666, 220 664 C 213 662, 205 659, 201 657 C 169 645, 162 642, 151 636 C 137 629, 121 620, 111 613 C 85 595, 74 581, 67 559 C 64 548, 67 527, 75 511 C 89 482, 137 433, 170 413 C 173 412, 177 408, 180 406 C 195 395, 236 373, 261 363 C 285 352, 309 344, 340 336 C 352 333, 392 326, 408 324 C 459 319, 514 327, 560 346 C 565 349, 571 351, 572 351 C 574 352, 564 345, 557 340 C 504 304, 436 289, 357 296 M 434 375 C 384 381, 355 421, 367 468 C 372 489, 391 510, 413 518 C 462 537, 515 514, 532 466 C 533 462, 534 458, 534 458 C 533 458, 529 459, 525 461 C 504 472, 487 471, 468 460 C 459 455, 454 450, 449 440 C 439 421, 441 400, 455 382 C 457 378, 459 375, 459 375 C 458 374, 441 374, 434 375',
  };

  let host = null;
  let btn = null;
  let lastText = '';
  let cooldownInterval = null;
  // True from the moment a create request starts until the post-create
  // cooldown finishes. Guards against spamming the server's create-rate
  // limiter (10/min/IP) by rapid-fire clicking the bubble.
  let locked = false;
  let bubbleEnabled = true;

  chrome.storage.sync.get({ bubbleEnabled: true }).then((s) => { bubbleEnabled = s.bubbleEnabled; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes.bubbleEnabled) return;
    bubbleEnabled = changes.bubbleEnabled.newValue;
    if (!bubbleEnabled) hideButton();
  });

  function drawLogo() {
    const SVG = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '12 18 700 700');
    for (const [name, d] of Object.entries(LOGO)) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('class', name);
      path.setAttribute('fill-rule', 'evenodd');
      path.setAttribute('d', d);
      svg.append(path);
    }
    return svg;
  }

  function createButton() {
    host = document.createElement('div');
    host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; z-index: 2147483647;';
    const style = document.createElement('style');
    style.textContent = STYLE;
    const label = document.createElement('span');
    label.className = 'label';
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.append(drawLogo(), label);
    // Keeps the selection, which a press would otherwise clear before the click.
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', onButtonClick);
    host.attachShadow({ mode: 'closed' }).append(style, btn);
    document.documentElement.append(host);
  }

  function setLabel(text) {
    btn.querySelector('.label').textContent = text;
    // The label makes it wider: keep it on screen.
    const left = Math.min(parseFloat(btn.style.left), innerWidth - btn.offsetWidth - 8);
    btn.style.left = `${Math.max(8, left)}px`;
  }

  function showButton(rect) {
    if (!btn) createButton();
    btn.classList.remove('busy', 'done', 'failed');
    btn.title = 'Send via Blink';
    btn.style.display = 'flex';
    const top  = Math.max(8, rect.top - 42);
    const left = Math.max(8, rect.right - 34);
    btn.style.top  = `${top}px`;
    btn.style.left = `${left}px`;
  }

  function hideButton() {
    if (btn) btn.style.display = 'none';
  }

  // Keeps the bubble visible with a ticking "wait Ns" label for
  // COOLDOWN_SECONDS, blocking further clicks (via `locked`) the whole
  // time, then hides it and unlocks for the next selection.
  const COOLDOWN_SECONDS = 5;
  function startCooldown(baseLabel) {
    clearInterval(cooldownInterval);
    let seconds = COOLDOWN_SECONDS;
    setLabel(`${baseLabel} (${seconds})`);
    cooldownInterval = setInterval(() => {
      seconds -= 1;
      if (seconds <= 0) {
        clearInterval(cooldownInterval);
        locked = false;
        hideButton();
        return;
      }
      setLabel(`${baseLabel} (${seconds})`);
    }, 1000);
  }

  function onSelectionChange() {
    // A link being made, or its countdown, keeps the bubble for itself.
    if (!bubbleEnabled || locked) return;
    const sel = window.getSelection();
    const text = sel ? sel.toString().trim() : '';
    if (!text || text.length > 10_000 || sel.rangeCount === 0) {
      hideButton();
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hideButton();
      return;
    }
    lastText = text;
    showButton(rect);
  }

  document.addEventListener('mouseup', (e) => {
    if (host?.contains(e.target)) return;
    setTimeout(onSelectionChange, 0);
  });

  document.addEventListener('mousedown', (e) => {
    if (locked || host?.contains(e.target)) return;
    hideButton();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !locked) hideButton();
  });

  async function onButtonClick() {
    if (!lastText || locked) return;
    locked = true;
    btn.classList.add('busy');
    setLabel('Encrypting…');
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'blink-create-from-selection', text: lastText });
      if (!resp?.ok) throw new Error(resp?.error || 'Failed to create link.');
      // Copied here, not in background.js: this click is a live user gesture
      // in the page itself, which the Clipboard API accepts. background.js's
      // chrome.scripting.executeScript route needs activeTab, which this
      // trigger (a click on content the page didn't grant us) doesn't have.
      await navigator.clipboard.writeText(resp.link);
      btn.classList.remove('busy');
      btn.classList.add('done');
      btn.title = 'Copied to clipboard';
      startCooldown('Link copied, next in');
    } catch (err) {
      // Visible failure state instead of silently vanishing, plus a logged
      // reason so it's debuggable from the page's own devtools console.
      console.error('[Blink extension] failed to create link:', err);
      btn.classList.remove('busy');
      btn.classList.add('failed');
      btn.title = err.message || 'Could not create the link. Check the console for details.';
      startCooldown(err.message || 'Failed, retry in');
    }
  }
})();
