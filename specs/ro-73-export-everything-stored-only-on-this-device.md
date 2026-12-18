# RO-73 — Export everything stored only on this device

- **Card:** `#63` `[RO-73]` (`In Progress`, `P1`, `area/storage`, `story`, `epic/writer-safety`, `high-risk/data-loss`)
- **Design brief:** [`specs/writer-safety.md`](writer-safety.md)
- **Status:** Reviewed by Claude; ready for Tope approval before building
- **Last verified against:** _unverified (pre-implementation)_

## Outcome

A user can take one `.zip` backup of everything that exists only on this device (device-only notes, unsent edits and unsent new notes, device-only images/attachments, and handle-less imported folders from iOS), with binary files preserved byte-for-byte.

## Acceptance criteria

- [ ] Given "Export local data" is tapped, then a zip downloads.
- [ ] Given notes held on this device, then the zip contains them.
- [ ] Given unsent edits, including new notes not yet synced, then the zip contains their text.
- [ ] Given images or attachments stored only on this device, then the zip contains them.
- [ ] Given a binary file in the zip, then it is byte-identical to the stored one.
- [ ] Given a folder imported without a handle (iOS), then the zip contains its files.

## Out of scope

- Importing a `.zip` backup back into Readover.
- Exporting remote-synced files that have no unsent local changes (already backed up at their source).
- Replacing the existing per-source Download button in Settings (`src/ui/settings.js:219`).
- Recovering failed non-GitHub `writeNote` calls that threw before `RO-84` lands (not in outbox yet).
- Adding any external zip library or runtime dependency.

## How it happens now

- **`src/lib/zip.js`:** `makeZip(files)` only accepts `{ path, text }` and runs `enc.encode(f.text)` (which silently encodes `undefined` as `"undefined"`). No binary support, no path sanitization, no ZIP32 overflow guard.
- **`src/library.js:484-506`:** `deviceNotesZip()` calls `sourceNotesZip(DEVICE_ID)`, which only exports `.md`/`.markdown`/`.txt` items for `DEVICE_ID`.
- **`src/attachments.js:179`:** `saveAttachment` caches every attachment in `store.blobs` under `sourceId: dest.id` with `sha: 'att:<ts>'` on both upload success and failure; the `uploaded` flag is not persisted, so failed-upload local-only blobs cannot be distinguished from cached remote blobs.
- **`src/sources/local.js:71, 140`:** Handle-less iOS folders have `src.mode === 'import'` and store their `File` objects in `store.blobs` (no `sha`, no `path` field — path is `key.slice(sourceId.length + 1)`).
- **`src/ui/settings.js` & `index.html`:** No "Export local data" button wired to a local backup zip.

## Design

### 1. Binary & safety hardening in `src/lib/zip.js`
- Extend `makeZip(files)` so each entry accepts either:
  - `{ path, text }` (UTF-8 encoded via `TextEncoder`; throw if `typeof f.text !== 'string'` so `undefined` is never encoded as `"undefined"`), or
  - `{ path, bytes }` where `bytes` is a `Uint8Array` (used directly without copying) or `ArrayBuffer` (`new Uint8Array(bytes)`).
- Compute `crc32(data)` and sizes directly over `Uint8Array` (stored method `0`, no compression), guaranteeing bit-for-bit identity for binary files.
- **ZIP32 overflow guard:** Throw a clear error if `files.length > 0xffff` or total offset/size exceeds `0xffffffff` instead of silently wrapping into a corrupt zip.
- **Path safety & collision deduplication:**
  - Normalize `\` → `/`, strip leading `/` and any `..` segments.
  - Deduplicate collisions case-insensitively (inserting `-2`, `-3` before the extension, or appending `-2` for extensionless names).

### 2. Persist upload status in `src/attachments.js`
- In `saveAttachment` (`src/attachments.js:179`), persist `localOnly: !uploaded` on the `store.blobs.put(...)` record so failed remote uploads are reliably identified as device-only attachments.

### 3. Collector function `exportLocalDataZip()` in `src/library.js`
Collect all local-only data into one zip, deduplicating by `key` across sections and writing a root **`manifest.json`** recording `{ exportedAt, entries: [{ zipPath, key, sourceId, kind, op?, baseSha?, outboxId? }], warnings: [...] }`:

1. **Device-only notes (`device/<path>`):**
   - Query `store.items.byIndex('sourceId', DEVICE_ID)` (handles `deviceSource(false) == null` gracefully).
   - For each note (`.md`, `.markdown`, `.txt`), read text from `store.content.get(item.key)` (falling back to `item.text` if present). If content is missing, record a warning in `manifest.json` rather than silently dropping it.
2. **Unsent edits & unsent new notes (`unsent/<sourceSlug>/<path>`):**
   - `sourceSlug` is sanitized `(src?.name || entry.sourceId || 'unknown')` (works even if the source was removed from `store.getSources()`).
   - Query `store.outbox.all()` (including entries with `error` or `sending: true`):
     - Skip `op === 'delete'` (no text to back up).
     - Dedupe by `key` so multiple queued puts/appends to the same note export once with the latest merged text:
       - `put` / `move`: use `entry.text` (guarding `typeof entry.text === 'string'`); for `move`, also export any `entry.edits[]` (`{ path, text }`).
       - `append`: use `(await store.content.get(entry.key))?.text` (which `queueAppend` already merged via `showLocally`), falling back to `entry.header + '\n\n' + entry.block` only if `content` is missing.
   - Scan `store.items.all()` for any item with `sha` starting with `local:` or `local-unsent:` not already exported by `key`, reading its text from `store.content.get(item.key)`.
   - If `localStorage.getItem('readover.draft')` parses as JSON (`{ title, body, tags, sourceId, folder, status }`, `compose.js:187`) with non-empty `title` or `body`, include it as `unsent/legacy-draft.md`.
3. **Device-only images & attachments (`device-attachments/<path>`):**
   - Query `store.blobs.all()`. Skip `rec.sha === 'session'` (ephemeral opened books from `app.js:1140`, which can be very large) and any `key` already exported.
   - Include every blob where `rec.sourceId === DEVICE_ID` **or** `rec.localOnly === true`.
   - Derive path from `rec.key.slice(rec.sourceId.length + 1)`.
   - Convert `rec.blob` to `Uint8Array` via `await rec.blob.arrayBuffer()` (record a warning in `manifest.json` if a blob fails to read).
4. **Folders imported without a handle (iOS) (`imported-folders/<sourceSlug>/<path>`):**
   - For each source in `store.getSources()` with `src.type === 'local' && src.mode === 'import'` (`local.js:71`):
     - Query `store.blobs.byIndex('sourceId', src.id)`. Skip any `key` already exported.
     - Derive path from `rec.key.slice(src.id.length + 1)`, read `Uint8Array` via `await rec.blob.arrayBuffer()`, and add as `{ path, bytes }` (recording a warning if a file fails to read).

Always include `manifest.json` so tapping "Export local data" always downloads a valid `.zip` (AC1). Return `{ blob: makeZip(files), count: files.length - 1, warnings }`.

### 4. UI trigger in Settings (`index.html` + `src/ui/settings.js`)
- Add an **"Export local data"** button (`#export-local-data-btn`) in Settings (Reading & Export tab).
- On click:
  - Disable button while building, call `exportLocalDataZip()`, trigger download of `readover-local-backup-YYYY-MM-DD.zip` via `URL.createObjectURL(blob)` + `<a download>`, and revoke the object URL in a `setTimeout` / `finally`.
  - Show a toast with the exported file count (and mention if any warnings occurred).
  - Catch and surface errors cleanly via `toast()`.

## Atomic implementation steps

1. **Harden `src/lib/zip.js`:** Add `bytes` (`Uint8Array` / `ArrayBuffer`) support, throw on `undefined` text and ZIP32 overflow, sanitize paths, and deduplicate collisions case-insensitively.
2. **Persist `localOnly` in `src/attachments.js`:** Store `localOnly: !uploaded` in `store.blobs.put(...)`.
3. **Implement `exportLocalDataZip()` in `src/library.js`:** Collect device notes, unsent outbox + `local:`/`local-unsent:` items + legacy draft, device-only/failed-upload blobs, and `mode === 'import'` local-folder blobs, plus `manifest.json`.
4. **Wire `#export-local-data-btn` in `index.html` and `src/ui/settings.js`.**
5. **Add `test-ro-73-export-local-data.js`** (and add to `package.json` `test` script):
   - Unit-test `makeZip` binary round-trip (parse local file headers + data + CRC32 in Node, no external deps) and error guards (`undefined` text, path sanitization, case-insensitive dedupe).
   - Test `exportLocalDataZip()` collector against mocked IndexedDB stores for AC2 (device notes), AC3 (outbox `put`/`append`/`move` with `edits[]`, `local:`/`local-unsent:` items, legacy draft), AC4 & AC5 (device-only & `localOnly: true` binary image byte-for-byte identical), AC6 (`mode === 'import'` iOS folder files).
   - Test DOM click handler for `#export-local-data-btn` (AC1: triggers `<a download="*.zip">` with `application/zip` Blob and revokes object URL).
6. **Update `spec.md`** to document the new local-data export behaviour (`AGENTS.md` rule).
7. **Verify:** Run `npm test` and check manual download on desktop Chrome & Android Chrome.

## Verification commands

```bash
npm test
```

- **Test scope:** Shared code (`src/lib/zip.js`, `src/library.js`, `src/attachments.js`, `src/ui/settings.js`) — full `npm test` suite including `test-ro-73-export-local-data.js`, plus manual check on staging (desktop Chrome & Android Chrome) until `RO-17` exists.
