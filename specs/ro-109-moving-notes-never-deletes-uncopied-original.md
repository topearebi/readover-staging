# RO-109 — Moving notes never deletes an original it has not copied

- **Card:** `[RO-109]` (`Ready (Next Up)`, `P1`, `area/sync`, `bug`, `high-risk/data-loss`)
- **Last verified against:** _unverified (pre-implementation)_

## Reproduction

With a GitHub note not yet opened (not in IndexedDB `content`), go offline, select it, and **Move to This device**. `moveNotesBetweenSources` runs `readText(n).catch(() => '')`, writes an empty copy to the destination, and queues the original for deletion. Reproduced with simulated storage on `a093149`.

## Outcome

A move cannot lose a note or overwrite it with stale or empty text.

## Acceptance criteria

- [ ] A failing test reproduces it first.
- [ ] Given a note that cannot be read, when moved, then no copy is written for it.
- [ ] Given that note, then its original is kept.
- [ ] Given that note, then the user is told it was not moved.
- [ ] Given other selected notes that can be read, then they move.
- [ ] Given a cached copy older than the source, then the current source text is moved.

## Out of scope

- Moving attachments.
- Changing how `readText(item)` behaves for normal reading (stale-cache offline fallback for viewing stays intact).

## Root cause & design

In `src/library.js`, `moveNotesBetweenSources` (line 549) currently does:

```js
const noteText = (await content.get(n.key))?.text ?? (await readText(n).catch(() => ''));
plan.push({ from: n, destPath, text: noteText || '' });
```

This has two data-loss bugs:
1. **Swallowed read failure:** `.catch(() => '')` turns an unreadable note into `''`, writes an empty copy to the destination, and deletes the original from the source.
2. **Unchecked cache:** `(await content.get(n.key))?.text` uses any cached text even when `cached.sha !== n.sha` (stale cache). Even falling back to `readText(n)` is unsafe for moves because `readText` falls back to stale `cached.text` when the adapter fails offline.

### Proposed behavior

1. **Strict read for moving (`readCurrentTextForMove(fromSrc, n)`):**
   - For `fromSrc.type === 'device'`: read from `content.get(n.key)`. If missing or `typeof cached.text !== 'string'`, fail the read for this note (do not substitute `''`).
   - For all other sources (`github`, `dropbox`, `webdav`, `s3`, `r2`, `local`):
     - Check `cached = await content.get(n.key)`.
     - If `cached && cached.sha === n.sha && typeof cached.text === 'string'`, use `cached.text`.
     - Otherwise (uncached or `cached.sha !== n.sha`), read directly from `adapter(fromSrc).readText(fromSrc, n)`. Do **not** fall back to stale `cached.text` or `''` on error. If the read succeeds, update `content.put({ key: n.key, sourceId: n.sourceId, sha: n.sha, text })` and use `text`.
2. **Per-note isolation in `moveNotesBetweenSources`:**
   - Build `plan` (readable notes) and `failed` (unreadable notes, e.g. `{ key: n.key, path: n.path, title: n.title, error }`).
   - Only notes in `plan` are written to `destSrc`, re-homed locally, and deleted/forgotten from `fromSrc`.
   - Notes in `failed` are never written to `destSrc` and never deleted or forgotten from `fromSrc`.
   - If `plan.length === 0`, skip destination writes and source cleanup completely.
   - Return `{ moved: plan.length, failed }` (and update `moveDeviceNotes` to pass it through).
3. **User notification in callers:**
   - Update all three callers of `moveNotesBetweenSources` / `moveDeviceNotes`:
     - `src/ui/notes.js`
     - `src/ui/settings.js`
     - `src/ui/setup.js`
   - When `failed.length > 0`:
     - If `moved === 0`, tell the user that the note(s) could not be read and were not moved (originals kept).
     - If `moved > 0`, tell the user how many moved and how many could not be read and were not moved.

## Atomic implementation steps

1. **Reproduce first (failing test):**
   - Create `test-ro-109-move-notes.js` (and add it to the `test` script in `package.json`) with a test reproducing the bug: moving an uncached remote note when the source adapter rejects must not write a copy and must not delete the original. Confirm it fails on current `main`.
2. **Fix `moveNotesBetweenSources` in `src/library.js`:**
   - Implement strict current-text reading (fresh cache hit by matching `sha` or direct adapter read; never stale cache or `''`).
   - Partition into `plan` and `failed`; skip writes/deletes when `plan.length === 0`; return `{ moved, failed }`.
3. **Update UI callers (`src/ui/notes.js`, `src/ui/settings.js`, `src/ui/setup.js`):**
   - Handle `{ moved, failed }` return value and surface a clear toast whenever `failed.length > 0` (both all-failed and partial-move cases).
4. **Complete automated tests in `test-ro-109-move-notes.js`:**
   - Unreadable note: no copy written to destination.
   - Unreadable note: original kept in source (no `queueDelete` / `deleteFile` / `forget`).
   - Unreadable note: user-facing message reports it was not moved (both all-failed and partial-move).
   - Mixed batch: readable notes move while unreadable notes are skipped and kept.
   - Stale cache (`cached.sha !== item.sha`): current source text is fetched and moved; if source read fails while cache is stale, note is not moved and original is kept.
5. **Verify:**
   - Run `npm test` and confirm all existing + new tests pass.
   - Report one line per acceptance criterion naming its passing test.

## Verification commands

```bash
npm test
```

- **Test scope:** Shared code (`src/library.js`, `src/ui/notes.js`, `src/ui/settings.js`, `src/ui/setup.js`) — unit and regression tests via `npm test`, plus manual check on staging (Android Chrome and desktop Chrome) until RO-17 exists.
