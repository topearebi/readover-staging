# RO-96 — Scripts inside a book never run

- **Card:** `[RO-96]` (`Ready (Next Up)`, `P1`, `high-risk/auth`, `area/build`, `area/reader`)
- **Decision:** `docs/decisions/0010-tokens-stay-in-the-browser.md` (RO-53)
- **Last verified against:** _unverified (pre-implementation)_

## Outcome

Opening a book (reflowable EPUB, fixed-layout EPUB, or PDF) cannot execute scripts or inline event handlers in the app's origin, so hostile book content cannot read stored credentials (`localStorage` / IndexedDB tokens) or user notes.

## Out of scope

- Restricting `connect-src` (users configure arbitrary GitHub, Dropbox, WebDAV, and S3/R2 endpoints).
- Separate security page (`RO-98`), device wipe (`RO-46`), or broader hostile-content test suite (`RO-45`).

## Settled decisions & constraints

- **Tokens stay in the browser** (`docs/decisions/0010-tokens-stay-in-the-browser.md`), protected by a strict Content Security Policy (CSP) plus hostile-content tests.
- **No build step:** Readover serves plain static files (`index.html`, `src/`, `vendor/`, `sw.js`). Any new runtime JS file (e.g., `src/boot.js`) must be added to `SHELL` in `sw.js` and pass `lint-no-undef.js` and `test-pwa-capabilities.js`.
- **Foliate iframes:**
  - `vendor/foliate-js-78914ae/paginator.js:244` and `vendor/foliate-js-78914ae/fixed-layout.js:86` currently set `sandbox="allow-same-origin allow-scripts"` (citing WebKit bug 218086 for events).
  - Because `allow-same-origin` + `allow-scripts` lets a book's `<script>` or inline event handler escape/access the parent origin, **CSP must block all inline scripts, `eval`, and `blob:`/`data:` script execution**, limiting `script-src` strictly to `'self'` (the app's own files).
  - If `allow-scripts` is retained for WebKit event compatibility, verify that the inherited/applied CSP prevents `<script>` and inline `on*` handlers inside `blob:`-backed book iframes from running. If `allow-scripts` can be removed without breaking page turns or text selection/highlighting, note and verify both.
- **PDF viewer:** `src/viewers/pdf.js` and vendored `pdf.js` must continue to load and render PDFs (ensure `worker-src 'self' blob:` or `'self'` as required by pdf.js, and `img-src 'self' blob: data: https:` / `style-src 'self' 'unsafe-inline'` if needed for EPUB/PDF rendering without triggering CSP violations on startup).
- **Existing inline scripts/handlers in `index.html`:**
  - Lines 5–13: staging `noindex` meta tag injection.
  - Lines 31–67: pre-paint theme application + `#boot-error-boundary` error trap.
  - Lines 81–82: `onclick="..."` handlers on the `Clear cache & reload` and `Reload` buttons inside `#boot-error-boundary`.
  - All of these must be moved to an external file (e.g. `src/boot.js`) loaded via `<script src="./src/boot.js"></script>` (non-module, synchronous in `<head>` so theme applies before first paint and boot errors are still caught, with `DOMContentLoaded` or delegated listeners for the two recovery buttons).

## Atomic implementation steps

1. **Reproduce first (failing test):**
   - Add a test (e.g., `test-ro-96-csp.js` or a dedicated section in the test suite wired into `npm test`) that loads a minimal test EPUB containing an inline `<script>` (and/or inline `onload`/`onclick` handler) and proves it currently executes (or demonstrates the missing CSP + `allow-scripts` exposure).
2. **Externalize inline JS from `index.html`:**
   - Create `src/boot.js` containing the staging `noindex` check, pre-paint theme setup, boot error boundary handler, and click listeners for the `Clear cache & reload` and `Reload` buttons (give the buttons IDs, remove `onclick="..."` attributes).
   - Reference `<script src="./src/boot.js"></script>` in `index.html` `<head>` and remove both inline `<script>` blocks.
   - Add `'./src/boot.js'` to `SHELL` in `sw.js`.
3. **Add strict Content-Security-Policy:**
   - Add `<meta http-equiv="Content-Security-Policy" content="...">` in `index.html` `<head>` with:
     - `default-src 'self'`
     - `script-src 'self'` (no `'unsafe-inline'`, no `'unsafe-eval'`, no `blob:`, no `data:`)
     - `object-src 'none'`
     - `base-uri 'self'`
     - `style-src 'self' 'unsafe-inline' blob: data:` (needed for EPUB/PDF/UI inline styles)
     - `img-src 'self' blob: data: https:` (covers book images, covers, and note images)
     - `font-src 'self' blob: data:` (covers Literata + embedded EPUB fonts)
     - `frame-src 'self' blob:` (covers foliate book iframes)
     - `worker-src 'self' blob:` (covers service worker and PDF.js worker if used)
     - `connect-src *` (explicitly out of scope to restrict user-supplied sync servers)
   - Verify whether `blob:` book iframes in `paginator.js` and `fixed-layout.js` inherit the parent document's CSP across Chromium/WebKit/Firefox, or if foliate's blob HTML also needs the CSP `<meta>` / sandbox adjustment so `<script>` and inline `on*` handlers never execute in reflowable or fixed-layout EPUBs.
4. **Add automated tests covering all RO-96 acceptance criteria:**
   - Reflowable EPUB with `<script>` does not execute.
   - Fixed-layout EPUB with `<script>` does not execute.
   - Book with inline event handler (`onerror`/`onload`/`onclick`) does not execute.
   - App startup produces zero CSP violation (`securitypolicyviolation`) events and `index.html` contains zero inline `<script>` blocks or `on*` attributes.
   - Book page turning, text selection/highlighting, and PDF display still work.
5. **Verify & document:**
   - Run `npm test` and confirm all existing + new tests pass.
   - Record one line per RO-96 acceptance criterion naming its passing test (or real-browser check) for the PR.

## Verification commands

```bash
npm test
```

- **Test scope (from `runbooks/product-board.md`):** Shared code (`index.html`, `sw.js`, foliate reader) — run full unit/regression suite (`npm test`) plus real-browser verification (Playwright or manual browser check) for:
  - zero `securitypolicyviolation` events on startup
  - reflowable EPUB with `<script>` and inline handler blocked
  - fixed-layout EPUB with `<script>` blocked
  - page turns, text highlighting, and PDF rendering working normally
