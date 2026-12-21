# Feature Brief: Writer Safety (v4.2.0)

**Epic:** `RO-09` (`#10`) · **Brief card:** `RO-104` (`#90`) · **Target release:** `v4.2.0`  
**Re-based 2026-12-21:** the target moved from `v4.1.0`, which already shipped the ui-themes 2.1 integration and `RO-73`.
**Status:** Approved (Tope, 2026-12-18; reviewed by Claude)  
**Decisions:** [`0005-notes-autosave.md`](../docs/decisions/0005-notes-autosave.md), [`0003-merge-keeps-both-on-a-clash.md`](../docs/decisions/0003-merge-keeps-both-on-a-clash.md)  
**Supersedes:** [`docs/writer-workspace-spec.md`](../docs/writer-workspace-spec.md) §2.1, §2.3, §2.4, §2.6, §4.2, §4.4, and §8 decisions 3 & 6 (specifically: **no IndexedDB v3 `drafts` store** — `store.js` stays at `DB_VERSION = 2`).  
**Related critique:** [`docs/design-critiques/writer.md`](../docs/design-critiques/writer.md) (`F1`, `F2`, `F3`, `F5`, `F6`, and the `#writer-status` `aria-live="polite"` item in `F16`).  
**High-risk areas (`AGENTS.md`):** `high-risk/data-loss`, `high-risk/migration` (human review required before merge). Any new runtime JS module added during this epic must be added to `SHELL` in `sw.js`.

---

## 1. Outcome and Out of Scope

### Outcome
A user never loses writing and never has to remember to save. Every note — new, existing, or started from a quote/source — autosaves to the device from the first typed character, flushes before leaving via any path (browser/Android Back, Escape, in-app navigation, reload, or tab close), coordinates across tabs, queues writes for every writable source, and preserves both versions as a conflict copy whenever a source changed elsewhere.

### Out of Scope
- Markdown authoring shortcuts, list continuation, and in-canvas preview (`RO-23`).
- Writing beside a source / split companion workspace (`RO-138`).
- Three-way text merge (`RO-18`). *Note on Decision 0003:* v4.2.0 delivers conflict copies on any `sha`/revision mismatch; merging non-clashing changes within a file is deferred to `RO-18` (and `docs/architecture-spec.md` §7.2–7.4 remains to be updated there).
- Unrelated writer UI/a11y items from the Impeccable critique: `F4` (`.reader-dock` cancel restore), `F7` (duplicate folder trigger), `F8` (bottom bar safe-area/touch targets), `F9` (silent image-attach `console.error`), `F11` (status taxonomy), `F12` (`[[` popup positioning & `autoResize`), `F13` (`#research-drawer` `inert`/Escape layering), `F15` (`.writer-done-btn` contrast), `F16` (unlabelled inputs/combobox ARIA — except `#writer-status` `aria-live="polite"`, which is in `RO-78`), `F17`, `F18`. (`F14` dark mode was fixed in `RO-10`.)
- **Actual code removal in scope:** Delete `confirm('Discard your changes?')` and the `isDirty()` prompt on `#writer-back` (`src/ui/compose.js:175`). *(The Save/Discard sheet and Overwrite choice were unimplemented proposals in `writer-workspace-spec.md` §2.1/§2.4 and are dropped per Decision 0005.)*

---

## 2. Note State Lifecycle (First Character to Synced)

Every note in the writer moves through these states without requiring a manual Save action:

1. **Empty / Unstarted** — Writer opened for a new note (or quote/source note before typing). No file or local record exists yet. Leaving creates nothing.
2. **Active on Device (Autosaving)** — From the first typed character (`RO-76`, `RO-77`) or first edit to an existing note (`RO-57`), changes are debounced to local IndexedDB (`items` + `content`) and flushed on `visibilitychange` (`hidden`), `pagehide`, and any leave action (`RO-55`, `RO-72`).
   - **Refresh-wipe protection:** Local-only autosaves MUST be protected from `applyFileList` (`src/library.js:159-199`) by using `sha: 'local-unsent:<id>'` (or by writing directly to `outbox` with a deferred-send timestamp) so a background library refresh can never delete a not-yet-enqueued new note or overwrite an unqueued edit.
   - **New-note filename (`RO-76`):** On the first typed character, allocate a stable path (derived from title if present, otherwise a unique untitled slug). Do not rename on every keystroke; rename only on explicit title commit/leave if needed. If the user clears all text before leaving a never-synced new note, remove the empty local note cleanly.
   - **Baseline capture:** Record `openBaseSha` when opening an existing note (using `committedSha` or the `after` chain if the note's `sha` is already `local:*`).
3. **Queued in Outbox** — At sync moments defined by `RO-83` (idle pause, leaving the writer, visibility change, explicit Done), the latest local text is enqueued in IndexedDB `outbox` for any non-device writable source (`RO-84`), passing `openBaseSha` explicitly. Repeated unsent edits to the same key fold into one queued `put` entry while preserving `openBaseSha`.
4. **Sending (In-Flight)** — The outbox sender locks the entry (`sending: true`), reads the current remote/source version (`RO-80`), and compares it against `baseSha`. Further edits typed while sending are saved locally and chained (`after: entry.id`) so nothing is dropped (`RO-56`).
5. **Synced** — Source write succeeds; `items` and `content` update with the committed `sha`, the outbox entry is removed, and `#writer-status` (`aria-live="polite"`) reflects that the note is safe at its source (`RO-78`).
6. **Conflict Copy Created** — If the source version changed since `baseSha` (and differs from local text), the remote version is kept intact and the local version is written beside it as a conflict copy (`RO-81`).
   - **Preventing repeated conflict copies:** After `outbox.send` creates a conflict copy and resets the original item to remote text (`outbox.js:264`), if the writer is still open on that note, rebase `openBaseSha` or switch the active writer to the conflict copy path so subsequent autosaves do not spawn a new `(conflict …)` file on every cycle.
   - **Quiet notice (Decision 0005 + `F6`):** Show a quiet, non-blocking inline notice (`RO-82`) informing the writer that a conflict copy was made — never a blocking modal or Overwrite prompt.
7. **Retry / Offline Wait** — If offline, if a provider request fails, or if an FSAA local folder lacks a user-gesture write permission, the note remains intact on-device and in `outbox` with its error recorded; the queue retries when connectivity or permission is restored.

---

## 3. Storage Layout (Device and Each Source)

### On This Device (IndexedDB `readover` v2 — no schema bump)
- **`items` store** (`keyPath: 'key'`, key = `<sourceId>|<path>`): Note metadata (`path`, `folder`, `name`, `kind`, `sha`, `committedSha`, `addedAt`, `written`). Unqueued local autosaves use `local-unsent:<id>`; queued edits use `local:<outboxId>`; device-only notes use `dev:<ts>`.
- **`content` store** (`keyPath: 'key'`): Full Markdown text (`{ key, sourceId, sha, text }`), serving as the immediate source of truth on this device.
- **`outbox` store** (`keyPath: 'id'`, index `key`): Queued `put`, `append`, `move` (including renames with `edits`/`subs`), and `delete` operations across **all** non-device writable sources (`RO-84`), carrying explicit `baseSha`, `text`, `after`, `sending`, and `error`.
- **Cross-tab coordination (`RO-58`):** Reuse the existing `BroadcastChannel('readover-sync')` (`src/sync.js:524`) and `note-updated` handler (`src/app.js:1769`) to announce active edits/saves for a note key so two open tabs never silently overwrite each other.
- **Session revert snapshot (`RO-71`):** In-memory copy of the note's text as it was when opened in the writer, enabling "Revert changes made since opening".
- **Device-only & unsent protection (`RO-73`, `RO-74`):** Export packages all device-only notes (`sourceId === 'device'`) plus any unsent outbox entries. Cache-clearing entry points (`clearAllBookCaches`, `boot.js` `clearCachesAndReload`), `purgeSource`, `outbox.discard`, and `outbox.process()` (when a source is removed, `outbox.js:199-201`) must never silently drop unsent writing or device-only notes.
- **Legacy `localStorage['readover.draft']`:** Migrated once on upgrade into a real note, then deleted (`RO-75`).

### At Each Source
| Source Type | Current Behaviour (`src/library.js` & `src/outbox.js`) | Target Behaviour (v4.2.0) |
|---|---|---|
| **This device (`device`)** | `upsertText()` writes directly to IndexedDB (`dev:<ts>`). | Unchanged for writes; protected from cache clear (`RO-74`) and exportable (`RO-73`). |
| **GitHub (`github`)** | `outbox.js` calls `github.*` directly; `baseSha` captured at save time. | `outbox.js` uses explicit `openBaseSha`; conflict copy written beside remote file on mismatch (`RO-81`). |
| **Dropbox (`dropbox`)** | Direct `dropbox.putFile()` (`mode: 'overwrite'`), no queue, no pre-read. | Routed through `outbox` provider adapter (`RO-84`); pre-reads rev/content (`RO-80`); uses conditional `update` with `rev` (or documents residual race) and creates conflict copy on clash (`RO-81`). |
| **WebDAV (`webdav`)** | Direct `webdav.putFile()`, no queue, no pre-read. | Routed through `outbox` provider adapter (`RO-84`); pre-reads ETag/content (`RO-80`); uses `If-Match` where supported and creates conflict copy on clash (`RO-81`). |
| **S3 / R2 (`s3`, `r2`)** | Direct `s3.putFile()`, no queue, no pre-read. | Routed through `outbox` provider adapter (`RO-84`); pre-reads ETag/content (`RO-80`); uses `If-Match` where supported and creates conflict copy on clash (`RO-81`). |
| **Local Folder (`local` / FSAA)** | Direct `local.writeText()`, no queue, no pre-read. | Routed through `outbox` provider adapter (`RO-84`); pre-reads mtime/content (`RO-80`); creates conflict copy on clash (`RO-81`); if background send lacks permission, holds in `outbox` until user gesture grants access. |

---

## 4. Failure Cases and Expected Results

| Failure Case | Expected Result | Cards |
|---|---|---|
| **Browser / Android Back, swipe back, Escape, `Ctrl+Home`, or `closeAll()` while editing** | `popstate` and `closeAll()` (`overlay.js:5-9, 85-124`) close synchronously; the writer's close handler captures textarea text synchronously, fires the local IndexedDB write (backed by `pagehide` flush), and resets dirty state in `closeCanvas()`. No `confirm()`, no lost text. | `RO-55`, `RO-72` |
| **Reload, crash, or mobile OS tab discard mid-sentence** | Debounced autosave + `visibilitychange`/`pagehide` flush already persisted the note to IndexedDB `items`/`content` with refresh protection; reopening shows the latest text. | `RO-57`, `RO-76`, `RO-77` |
| **Library refresh while autosaving** | `applyFileList` respects `local-unsent:*` and `outbox.pendingKeys()`, never deleting an unqueued new note or overwriting an unqueued edit. | `RO-57`, `RO-76`, `RO-83` |
| **Repeated `Ctrl/⌘+Enter` or overlapping autosave + Done** | Single re-entrancy lock (`isSaving`) + outbox chaining (`after`) ensures at most one note is created and no edit is dropped. | `RO-56` |
| **Same note open in two browser tabs** | Tabs coordinate via `BroadcastChannel('readover-sync')`; a second tab cannot silently overwrite newer edits from the first tab. | `RO-58` |
| **Remote/source file changed while writer was open** | Outbox compares against `openBaseSha` (and pre-reads non-GitHub sources); remote file stays intact, local version is saved as a conflict copy, writer rebases/switches to prevent repeated copies, and a quiet inline notice informs the writer. | `RO-80`, `RO-81`, `RO-82` |
| **Changing folder while editing a note that changed at source** | Folder move checks source state first and never overwrites or drops a newer version at the old or new path. | `RO-79` |
| **Offline, provider error, or FSAA permission needed** | Local copy is preserved immediately; outbox holds the entry and retries when back online or permission is granted; `#writer-status` (`aria-live="polite"`) shows local/pending state. | `RO-78`, `RO-83`, `RO-84` |
| **Cache clear, source removal, or outbox discard** | `clearCachesAndReload` / `clearAllBookCaches`, `purgeSource`, and `outbox.process()` (removed source) never silently drop unsent edits or device-only notes. | `RO-74` |
| **Device-only notes need backup** | User can export everything stored only on this device. | `RO-73` |
| **User wants to abandon an editing session** | "Revert" restores the note to its open-time snapshot. | `RO-71` |
| **Programmatic insert (`[[link]]`, citation, image) followed by `Ctrl+Z` / tap undo** | Insertions preserve native undo stack (`execCommand('insertText')` with fallback) and/or offer tap undo. | `RO-59`, `RO-85` |

---

## 5. Migration from Current Release (v4.0.x) Without Losing Drafts

In v4.0.x, an unfinished new note is stored in `localStorage['readover.draft']` as JSON:
`{ title, body, tags, sourceId, folder, status }`.

On first boot (or first writer open) after upgrading to v4.2.0 (`RO-75`):
1. Read `localStorage.getItem('readover.draft')`. If malformed JSON or empty (`!title.trim() && !body.trim()`), remove it safely without throwing.
2. Resolve the target source from `sourceId`; if that source is missing **or read-only** (`!canWrite(src)`), fall back to `device` (`deviceSource(true)`).
3. Make migration idempotent (e.g. check for an already-migrated marker/path before creating) so a crash between writing the note and removing `readover.draft` cannot create a duplicate on the next boot.
4. Write the note durably to IndexedDB (`items` + `content`, and `outbox` if non-device) using `newNotePath` and `newNoteText`.
5. Only **after** the IndexedDB write resolves, remove `readover.draft` from `localStorage`.
6. `RO-37` (`#36`) is superseded by this migration and can be closed once `RO-75` lands.

---

## 6. Build Order

### Wave 1a — Core Storage, Autosave & Outbox (13 cards, ship together in `v4.2.0`)
1. **Local safety foundation:** `RO-73` (device export), `RO-74` (safe cache clear / source removal).
2. **Core autosave & migration:** `RO-57` (autosave existing notes), `RO-76` (new note from first character), `RO-75` (migrate v4.0 `readover.draft`).
3. **Leaving & concurrency:** `RO-56` (no overlapping saves/duplicates), `RO-55` (Back saves without loss), `RO-72` (all in-app exits save first), `RO-58` (two-tab safety via `readover-sync`).
4. **Universal outbox & conflict safety:** `RO-84` (outbox provider adapter for Dropbox/WebDAV/S3/R2/folder), `RO-80` (read source before write), `RO-81` (conflict copy on clash), `RO-83` (sync timing while autosaving).

### Wave 1b — Complete `v4.2.0` Autosave Experience (5 cards, ship in `v4.2.0` before tagging)
5. **Status, conflict notice & revert:** `RO-78` (show where text is safe, `aria-live="polite"`), `RO-82` (quiet conflict copy notice), `RO-71` (revert changes since opening).
6. **Remaining autosave flows:** `RO-77` (quote/source note autosave), `RO-79` (folder change conflict safety).

### Wave 2 — Undo Polish (2 P2 cards, `v4.2.0` or `v4.2.1`)
7. **Undo:** `RO-59` (`Ctrl+Z` undoes programmatic inserts), `RO-85` (tap to undo insert).

---

## 7. Verification Commands

Writer safety touches shared modules (`src/ui/compose.js`, `src/ui/overlay.js`, `src/store.js`, `src/outbox.js`, `src/sync.js`, `src/library.js`), so every PR uses the **Shared code** testing tier:

- **Lint & full automated suite:**
  ```bash
  npm test
  ```
  *(Runs `lint-no-undef.js`, `lint-css.js`, `test-pwa-capabilities.js`, `test-interactive-views.js`, `test-cold-boot.js`, `test-sw-update.js`, `test-full-suite.js`, all `test-ro-*.js` regression tests, and `test-promote.js`.)*
- **Per-card regression tests:** Add a dedicated `test-ro-<nn>-*.js` test file for each card (wired into `package.json`'s `test` script), reproducing the bug first for bug cards (`RO-55`, `RO-56`, `RO-57`, `RO-58`, `RO-84`).
- **Real-browser verification (Playwright / manual on desktop Chrome & Android Chrome until `RO-17` lands):**
  - Dirty writer + browser/Android Back → saves synchronously and closes with text intact.
  - Reload mid-edit on existing note, new note, and quote/source note → text survives.
  - Two tabs open on same note → no silent overwrite.
  - `Ctrl+Z` after `[[` autocomplete / citation / image insert (`RO-59`).

---

## 8. Linked Cards

*(Acceptance criteria remain canonical on each card; not duplicated here.)*

- **Epic:** `#10` `[RO-09]` Writer safety patch
- **Brief:** `#90` `[RO-104]` Write the writer-safety feature brief
- **Wave 1a (Core):** `#48` `[RO-55]`, `#49` `[RO-56]`, `#50` `[RO-57]`, `#51` `[RO-58]`, `#62` `[RO-72]`, `#63` `[RO-73]`, `#64` `[RO-74]`, `#65` `[RO-75]`, `#66` `[RO-76]`, `#70` `[RO-80]`, `#71` `[RO-81]`, `#73` `[RO-83]`, `#74` `[RO-84]`
- **Wave 1b (Complete `v4.2.0`):** `#61` `[RO-71]`, `#67` `[RO-77]`, `#68` `[RO-78]`, `#69` `[RO-79]`, `#72` `[RO-82]`
- **Wave 2 (P2 Undo):** `#52` `[RO-59]`, `#75` `[RO-85]`
- **Superseded / waiting to close:** `#36` `[RO-37]`
