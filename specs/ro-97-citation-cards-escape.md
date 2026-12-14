# RO-97 — Note text in citation cards is never run as code

- **Card:** `[RO-97]` (`Ready (Next Up)`, `P1`, `high-risk/auth`, `area/reader`)
- **Last verified against:** _unverified (pre-implementation)_

## Outcome

User-supplied text rendered inside citation cards in `src/ui/reader.js` (`transformCitationCards`) — specifically `book_title`, source note title (`targetTitle` / `targetLink`), page number (`noteMeta.locator.page`), and chapter name (`noteAnchor.chapter`) — is always rendered as plain text and can never create HTML elements or execute code.

## Out of scope

- Visual redesign or layout changes to citation cards (keep exact DOM structure and CSS classes).

## Constraints

- **Use DOM APIs (`textContent` / `document.createTextNode` / `el()`), not `innerHTML` string interpolation**, for `sourceLink` (line 106) and `jumpBtn` (line 136) in `src/ui/reader.js`.
- Also guard line 113 (`quoteBody.innerHTML = clone.innerHTML.trim() || rawText.trim()`): when falling back to `rawText.trim()`, assign via `quoteBody.textContent` instead of `innerHTML`.
- Export `transformCitationCards` from `src/ui/reader.js` so automated tests can exercise it directly with `jsdom` (and ensure `lint-no-undef.js` and `test-ast-linkage.js` stay green).
- No changes to `sw.js` are needed unless a new runtime file is added (none is needed).

## Atomic implementation steps

1. **Reproduce first (failing test):**
   - Create `test-ro-97-citation-escape.js` (using `jsdom` + `transformCitationCards`) with hostile markup (e.g. `<img src=x onerror=alert(1)>`, `<b>bold</b>`, `<script>...</script>`) in `book_title`, source note title, page number, and chapter name.
   - Verify it fails before the fix (proving markup in `book_title` creates an element in `jumpBtn`).
2. **Fix `transformCitationCards` in `src/ui/reader.js`:**
   - Replace `sourceLink.innerHTML = ...` with DOM nodes where `targetTitle || targetLink` is set via `textContent`.
   - Replace `jumpBtn.innerHTML = ...` with DOM nodes where `bookTitle` and `locDetail` (page number or chapter name) are set via `textContent`.
   - Guard the `rawText` fallback on `quoteBody` to use `textContent`.
3. **Wire tests into `package.json`:**
   - Add `node test-ro-97-citation-escape.js` to `npm test` and add `"test:ro97": "node test-ro-97-citation-escape.js"`.
4. **Verify:**
   - All 5 acceptance criteria from `[RO-97]` have passing automated assertions in `test-ro-97-citation-escape.js`.
   - `npm test` passes completely.

## Verification commands

```bash
npm test
npm run test:ro97
```
