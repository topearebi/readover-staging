# RO-96 verification — scripts inside a book never run

Ticket: `[RO-96]` · Spec: `specs/ro-96-scripts-inside-a-book-never-run.md`

Run the automated checks with:

```bash
npm test
# focused:
npm run test:ro96
```

> Run status: `npm test` (including `test-ro-96-csp.js`, 12/12 checks) passed in `/home/ta/topegithub/readover-ro-96` on 2026-12-13. Real-browser verification (Playwright / manual check on staging) remains before moving to `Done`.

## Acceptance criteria → evidence

| Acceptance criterion | Evidence (automated unless marked) |
|---|---|
| Reflowable EPUB with `<script>` does not execute. | `test-ro-96-csp.js` → “RO-96 AC1/AC2: reflowable EPUB with \<script\> cannot run” (builds a real EPUB zip, reads `OEBPS/chapter.xhtml`, runs it through the foliate `transformTarget` contract; asserts the script body, element and `onload` are gone and the book CSP is present). |
| Fixed-layout EPUB with `<script>` does not execute. | `test-ro-96-csp.js` → “RO-96 AC1/AC2: fixed-layout EPUB with \<script\> cannot run” (same, with `rendition:layout = pre-paginated`). |
| Book with an inline event handler (`onerror`/`onload`/`onclick`) does not execute. | `test-ro-96-csp.js` → “RO-96 AC3: inline onerror/onload/onclick and javascript: URLs cannot run” and “RO-96 AC3: manifest script items are denied before they are loaded”. |
| App startup produces zero `securitypolicyviolation` events. | Automated static audit in `test-ro-96-csp.js`: “index.html has zero inline \<script\> blocks and zero on\* attributes”, “CSP locks scripts down and covers every startup asset”, “startup asset URLs all satisfy the CSP”, “no eval-like sinks anywhere in runtime code”. **Real-browser check (required before Done):** open the app, then evaluate `window.__readoverCspViolations` (boot.js records violations) and confirm it is an empty array. |
| `index.html` contains zero inline `<script>` blocks or `on*` attributes. | `test-ro-96-csp.js` → “index.html has zero inline \<script\> blocks and zero on\* attributes”; `test-full-suite.js` also asserts external `src/boot.js` and no inline handlers. |
| Book page turning, text selection/highlighting, and PDF display still work. | Automated wiring checks in `test-ro-96-csp.js` → “book page turns, selection and highlighting stay wired”, “PDF display keeps its renderer, text layer and same-origin worker”. **Real-browser check (required before Done):** turn pages and select/highlight text in a reflowable EPUB, turn pages in a fixed-layout EPUB, and open/scroll/select in a PDF. |

## Real-browser checklist (not yet automated; Playwright is not installed)

1. Serve the folder (`npm run dev`) and open it in Chromium, WebKit and Firefox.
2. Load a normal reflowable EPUB: page turns, text selection, highlight bar and saved highlight painting work; no `securitypolicyviolation` in the console.
3. Load a fixed-layout EPUB: page turns and zoom/fit work; no console CSP violations.
4. Load a hostile EPUB containing `<script>window.__pwned=1</script>` and `<body onload="window.__pwned=1">`: the chapter text renders, but `window.__pwned` stays `undefined` in both the app and the book frame, and no script runs.
5. Open a PDF: pages render, text selection works and highlights can be saved; the PDF.js worker loads from `./vendor/pdfjs-4.10.38/pdf.worker.min.mjs` (allowed by `worker-src 'self' blob:`).

## Why the foliate iframe sandbox keeps `allow-scripts`

`vendor/foliate-js-78914ae/paginator.js` and `fixed-layout.js` keep
`sandbox="allow-same-origin allow-scripts"` because WebKit bug 218086 stops
events in sandboxed book frames without it. Script execution is blocked by two
independent policies instead:

1. `index.html` sends `script-src 'self'`; `blob:` book documents inherit the
   parent policy in Chromium, WebKit and Firefox.
2. Before foliate creates each `blob:` URL, `src/viewers/book-security.js`
   removes every `<script>`, `on*` attribute, `javascript:`/`vbscript:` URL and
   `srcdoc` frame, refuses manifest script items (`allow = false`), and inserts
   `<meta http-equiv="Content-Security-Policy" content="script-src 'none'; …">`
   at the top of every book document. That meta policy is enforced even if a
   browser does not inherit the parent policy into a local-scheme document.

The sandbox is left unchanged so page turns, text selection and highlighting
keep working on WebKit; the CSP is the enforcement boundary.
