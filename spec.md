# Readover — System & Architectural Specification

**Version:** 4.0.0 (`src/version.js`, `package.json`, `sw.js` cache `readover-shell-v4.0.0`)
**Deployment:** <https://readover.topearebi.com> (static site, GitHub Pages; `CNAME`)
**License:** none applied yet (no LICENSE file). **Decided:** Apache-2.0 with DCO and a trademark policy (see `docs/architecture-spec.md` D14); not yet added to the repo
**Last verified against code:** 2026-11-22 (HEAD `fe00bb3`)

> **How this document was verified.** Every statement below was checked against the
> source, not against code comments. For each feature the entry point, the wiring
> (who imports or calls it) and, where relevant, the DOM element that triggers it were
> traced. Anything that is declared but never reached is marked as such.
>
> **Status legend**
> | Tag | Meaning |
> |---|---|
> | ✅ **Active** | Reachable from the running app |
> | ⚠️ **Partial** | Works, but differs from what the UI text or comments say |
> | 🗑️ **Orphaned** | Code exists and ships (even precached) but nothing calls it |
> | ⛔ **Removed / not implemented** | Referenced in text, tests or settings, but no implementation |

---

## 1. System Overview

Readover is an offline-first PWA for **re-reading**: it connects to Markdown note vaults and
book libraries (EPUB, PDF and other e-book formats, plus highlight exports from KOReader and
Kindle) and surfaces them as a randomised, memory-weighted feed. Notes are modelled as a
"digital garden" whose plants grow with thoughts and links and wilt when neglected.

> *"Note apps are built for writing. Readover is built for re-reading."* (`README.md`)

### 1.1 Architectural constraints (all verified)

1. **Zero build.** Native ES modules loaded from `index.html` (`src/app.js` is the only
   `<script type="module">` entry; everything else is imported statically or with
   `import()`). `npm run build` is a stub that prints "Build complete".
2. **No backend.** `server.js` (Express, port 3000) is a development static server only,
   plus a `/auth/callback` stub page. It is not deployed.
3. **Local-first.** Content, metadata, progress and the save queue live in IndexedDB;
   settings and source credentials live in `localStorage`. Remote providers are synced in
   the background.
4. **Format neutrality.** Notes are `.md` / `.markdown` / `.txt` with optional YAML-style
   frontmatter (Jekyll/Obsidian compatible). Books are opened as-is. JSON is read only when
   its path looks like a highlights export (`highlight|clipping|clipboard|koreader|kindle`).
5. **Vendored runtime libraries** in `vendor/` (see §12). No CDN at runtime.
   (`express` is a dev dependency of `server.js`; `acorn` is used by the linters; `jsdom` is
   listed in devDependencies but **no test imports it**.)

### 1.2 What is *not* in the app (spec history)

An earlier version of this document, and some UI strings, describe features that do not
exist. They are listed once here so they are not re-introduced by mistake:

| Claim | Reality |
|---|---|
| OPDS / external catalog browsing | ⛔ No OPDS code exists. `readover.catalogs` is a declared key in `store.js` (`LS.catalogs`) that nothing reads or writes. Text mentioning OPDS in `ui/diagnostics.js` (header comment) and `index.html:623` is stale. |
| JSZip vendored | ⛔ Not present. Zip export uses `src/lib/zip.js`, a small "stored" (uncompressed) zip writer supporting UTF-8 text and raw binary (`Uint8Array`) entries, used by `exportLocalDataZip()` (RO-73) and note exports. |
| `readover://clip?…` iOS URL scheme | ⛔ Not implemented. No `protocol_handlers` in the manifest and no handler. The settings card text says `readover://clip…`, but its **Copy** button copies an `https://…/#clip?text={text}&url={url}` link, which is what actually works (§9.2). |
| "Paste a quote" button in the writer | 🗑️ `#compose-paste` is rendered `hidden` with inline `display:none` and nothing un-hides it. The handler in `app.js` is unreachable from the UI. |
| Article saving ("Save an article") | 🗑️ See §9.3. |

---

## 2. Component Hierarchy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ index.html — single page: header, three views, tab bar, <dialog> sheets     │
├─────────────────────────────────────────────────────────────────────────────┤
│ app.js            controller: boot, feed, card actions, sync orchestration  │
├─────────────────────────────────────────────────────────────────────────────┤
│ VIEWS (src/ui)                                                              │
│  Feed ........ card.js (+ app.js)      Shelf ..... shelf.js                 │
│  Notes ....... notes.js                Settings .. settings.js (4 tabs)     │
│  Note reader . reader.js               Writer .... compose.js               │
│  Observatory . observatory.js          Setup ..... setup.js                 │
│  Capture ..... capture.js              Growth .... growth.js                │
│  Diagnostics . diagnostics.js          Status .... status.js, staging-banner│
│  Overlay stack overlay.js, sheet.js, types.js, highlight-note.js, appearance│
├─────────────────────────────────────────────────────────────────────────────┤
│ VIEWERS (src/viewers)  book.js (foliate-js) · pdf.js (PDF.js)               │
├─────────────────────────────────────────────────────────────────────────────┤
│ DOMAIN (src)                                                                │
│  feed · garden · filters · learn · dates · clock · notes-index · observatory│
│  markdown · notefile · insights · imports · relink · attachments · covers   │
│  clip                                                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│ STORAGE & SYNC (src)                                                        │
│  store (IndexedDB + localStorage) · library (source router) · outbox (GitHub)│
│  sync (data home + cross-tab)                                               │
├─────────────────────────────────────────────────────────────────────────────┤
│ ADAPTERS (src/sources)  github · dropbox · webdav · s3 (also R2) · local    │
├─────────────────────────────────────────────────────────────────────────────┤
│ sw.js — shell precache, network-first shell, cache-first vendor, share POST │
└─────────────────────────────────────────────────────────────────────────────┘
```

* **Three top-level views:** Feed, Shelf, Notes (`showView`, tab bar in `index.html`).
  Everything else is a full-screen overlay (reader, book, PDF, writer) or a `<dialog>`
  sheet (scope, settings, observatory, diagnostics, setup, capture, growth, …).
* `src/wakelock.js` is a one-line re-export of `src/utils/wakelock.js` (the reader modules
  import both paths; both resolve to the same code).

---

## 3. Storage

### 3.1 IndexedDB (`store.js`) — ✅ Active

Database `readover`, **version 2**, one DB for every source. Records are keyed
`"<sourceId>|<path>"` (`keyOf`).

| Store | Key | Index | Contents |
|---|---|---|---|
| `items` | `key` | `sourceId` | `{ key, sourceId, path, folder, name, kind, sha, size?, addedAt?, written?, … }` plus cached clock/date fields |
| `content` | `key` | `sourceId` | `{ key, sourceId, sha, text }` — note text |
| `state` | `key` | `sourceId` | `{ lastSeen, seen, starred, hidden, … }` |
| `thumbs` | `key` | `sourceId` | `{ blob, title, author, sha }` — cover + book metadata |
| `progress` | `key` | `sourceId` | `{ pct, loc, updatedAt, highlights[] }` |
| `blobs` | `key` | `sourceId` | `{ blob, sha }` — book binaries (downloaded, imported or session) |
| `handles` | out-of-line (`sourceId`) | — | `FileSystemDirectoryHandle` for local folders |
| `outbox` | `id` | `key` | queued GitHub mutations (see §3.4) |

* Version 1 created the first seven stores; version 2 added `outbox`.
* `blobs` also holds short-lived share-target files keyed `session:share|<name>` /
  `shared:<name>`, and ephemeral reader sessions `session:book|…` / `session:note|…`
  (`content` for the latter).
* `migrateLegacy()` upgrades from the pre-v3 layout (per-source `ReadOver_<id>` databases and
  `readover_vault_profiles`), then sets `readover.migrated`.

### 3.2 `localStorage` — ✅ Active

| Key | Purpose |
|---|---|
| `readover.sources` | Array of connected sources (credentials included, **plaintext**) |
| `readover.token` | Global fallback GitHub token |
| `readover.prefs` | Preferences (below) |
| `readover.prefsAt` | Per-pref timestamps for sync merge |
| `readover.removedSources` | Tombstones so a removed source is not re-added from another device |
| `readover.sync.dirty`, `readover.sync.remote`, `readover.lastSync.*`, `readover.crossTabPing` | Sync bookkeeping |
| `readover.learn` | Device-local feed-learning scores |
| `readover.today` | Cards seen today (break suggestions) |
| `readover.draft` | Legacy auto-saved draft of a **new** note. Since RO-76 the writer creates a real note from the first typed character and no longer writes this; RO-75 migrates an old value |
| `readover.lastNoteSource`, `readover.statusByFolder`, `readover.dataHomeChosen`, `readover.nudge.safe`, `readover.bookFont`, `readover.migrated` | Misc UX state |

**Preferences** (`DEFAULT_PREFS`): `theme` (`system|light|dark`), `scope`, `folder`,
`filter`, `highlightMix` (default 0.5), `dataHome`, `dropboxAppKey`, `notesHome`,
`notesFolder`, `booksHome`, `booksFolder` (default `books`), `attachmentsVault`
(`same-as-note|s3|dropbox|device`), `highlightsFolder` (default `Highlights`),
`attachmentsFolder` (default `attachments`), `readerTheme` (`paper|sepia|dark|night`),
`readerFont` (`serif|sans`), `readerLineHeight` (`compact|normal|relaxed`),
`readerFontSize` (80–180 %), `pdfFit` (`width|page|custom`), `removedSources`. Further keys
are written on demand and have **no entry in `DEFAULT_PREFS`**: `feedGrowth`, `feedTypes`,
`learn` (default on), `breakAfter`. Several keys have legacy aliases
(`newNotesHome`, `acquiredBooksHome`, `attachmentsDestination`) that `setPrefs` keeps in step.

`SYNCED_PREFS` (those that follow you between devices) are: `theme`, `highlightMix`,
`corsProxyUrl`, `dropboxAppKey`, the notes/books/attachments/highlights location prefs,
the reader appearance prefs, `pdfFit` and `removedSources`. View filters and `dataHome` are
per device.

> 🗑️ **`corsProxyUrl`** is defined, defaulted and synced, but **nothing reads it** (no UI,
> no fetch wrapper). It is dead configuration.

### 3.3 Sources and providers — ✅ Active

Source types: `github`, `dropbox`, `webdav`, `s3` (Cloudflare R2 uses the same adapter and
`r2` is accepted as a type alias), `local`, and the implicit `device` source
(`DEVICE_ID = 'device'`, "This device") used before any library is connected.

`library.js` is the single router. Behaviour per provider (verified in `writeNote`,
`moveNote`, `deleteNote`, adapters):

| Provider | List | Read | Write notes | Notes |
|---|---|---|---|---|
| **GitHub** | one recursive Git Trees request per sync | Public repo + no token: `raw.githubusercontent.com` (no API quota). Otherwise Blobs API by sha (fallback: Contents API) | **Through the outbox** (§3.4) | Token per source, else global token. 60 req/h anonymous limit is surfaced in errors. Clock dates via GraphQL, REST fallback. |
| **Dropbox** | recursive folder listing | text/blob download | direct `putFile`, then local cache updated | OAuth 2 **PKCE** (needs a Dropbox App Key in Settings → `dropboxAppKey`; the return `?code=` is handled in `boot()`), or a manually pasted token; refresh-token handling in `refreshAccessToken`. |
| **WebDAV** | PROPFIND | GET | direct `putFile` (MKCOL for folders) | Basic auth in the browser, so the server must allow CORS. |
| **S3 / R2** | list v2 | GET | direct `putFile` | Pure-JS SigV4 via Web Crypto. |
| **Local folder** | File System Access API (`mode: 'handle'`) or `<input webkitdirectory>` copy (`mode: 'import'`) | handle, or `blobs` store | `createWritable()` — **only** in `handle` mode (`canWrite = mode==='handle'`) | `import` mode (Safari/iOS/Firefox) is read-only. |
| **Device** | — | `content` store | local only; sha `dev:<timestamp>` | |

**Book binaries:** `insights.saveBookToVault()` stores the blob in `blobs`, then uploads to
Dropbox, WebDAV, S3/R2 or a writable local folder, rolling back locally if the upload fails.
There is **no GitHub branch** in that function or in `library.saveAcquiredBook`; a book added
to a GitHub-type books home stays on the device only.

**Binary ingestion is validated** (`utils/binary.js`: `validateBinaryPayload`, `cloneBlob`)
and paths are sanitised (`notefile.isPathSafe`, `sanitizeFilename`; hostile-path matrix is
tested).

### 3.4 Save queue / outbox (GitHub only) — ✅ Active

`outbox.js`. A GitHub write first lands locally (`items` + `content`, sha `local:<id>`) so the
UI shows it immediately; an entry is queued in `outbox` and a background sender commits it.

* Operations: `put` (`queueWrite`), `append` (`queueAppend`, used by `appendToFile`),
  `delete`, `move`/rename (`queueMove`, `queueRename`, which can also carry link rewrites for
  other notes and a frontmatter patch).
* Unsent edits to the same file are **folded** into one entry (newest text). Otherwise
  **each queued change is its own commit** — this is not general commit coalescing.
* Entries carry `baseSha`. If the file changed on GitHub since it was opened, **nothing is
  overwritten**: the local version is saved as `name (conflict <stamp>).md` and a
  `readover:conflict` event raises a toast.
* Offline entries wait; failed entries keep an `error`, shown by the status dot
  (`ui/status.js`: hidden / hollow ring / filled / red). `kick()` runs at boot and after
  writes; `process({retryErrors})` retries.
* `pendingKeys()` stops a library refresh from clobbering entries that have not been sent.

### 3.5 Data-home sync (`sync.js`) — ✅ Active

A "data home" is one writable GitHub, Dropbox or WebDAV source (S3 and local folders cannot
be a data home). It holds `.readover/state.json`, `seen.json`, `progress.json`, `prefs.json`:
favourites, hidden items, reading progress, feed history, synced prefs and the list of
libraries. Merge is **per entry, newest timestamp wins**; GitHub uploads are one
`commitFiles` commit built on the head that was read and re-read/re-merged if the head moved;
Dropbox/WebDAV upload files individually. The first writable source is chosen automatically
(`ensureDataHome`) unless the user picked one.

Triggers: boot, auto-sync on "important" changes (`startAutoSync`), tab becoming visible
(`syncAll`), periodic (`SYNC_EVERY = 15 min`), Settings → *Sync now*.
Cross-tab: a `BroadcastChannel('readover-sync')` plus a `localStorage` ping
(`readover.crossTabPing`) as fallback; `app.js` re-renders Notes/Shelf on
`note-updated` / `sources-changed`.

### 3.6 Library refresh — ✅ Active

`app.syncSource(src)` lists a source, diffs shas into `items`, fetches note text lazily
(`notes-index.downloadAll` = "Download all"), and leaves paths with pending outbox entries
alone. A boot with an empty `items` store forces a full sync. Removed sources are purged
(`store.purgeSource`) and tombstoned.

---

## 4. The Garden (`garden.js`) — ✅ Active

Computed live from the notes on the device and cached (keyed by item signature, ≥ 60 s TTL).
Nothing is written to files except when a note is **pruned**.

### 4.1 Inputs

* **Thoughts** = `1` if the note has your own words (text outside quotes, headings, code,
  markup, and outside `## Thoughts` / `## Related`) **+** one per **dated entry** under
  `## Thoughts` (`- 2026-11-22: …` or `- **2026-11-22:** …`).
* **Connections** = distinct notes linked **to or from** this one (wikilinks resolved via
  `notes-index`). A quote's source line (`> — [[Note]]`) does not count, nor do pruned notes
  (their outgoing links are ignored too), inbox items, or notes whose text isn't downloaded yet.
* **Last tended** = max(last change, latest dated thought). "Last change" is the GitHub
  last-commit date (`clock.js`), the file's own mtime for local folders, or the save time on
  the device; an unsent edit counts as now.

### 4.2 Stages (`stageOf`)

| Stage | Rule |
|---|---|
| `tree` | connections ≥ 5 |
| `sapling` | thoughts ≥ 2 **and** connections ≥ 2 |
| `sprout` | thoughts > 0 **or** connections > 0 |
| `seed` | otherwise |

Special stages: `pruned` (in an `Archive/` folder or frontmatter `pruned` set), `pending`
(text not downloaded, clock unknown), `inbox` (exports / grouped highlight files, see §7.3).

### 4.3 Health (`healthOf`) — days since last tended, **inclusive** upper bounds

| Stage | Healthy | Thirsty | Wilting |
|---|---|---|---|
| seed | ≤ 7 d | 8–30 d | > 30 d |
| sprout | ≤ 30 d | 31–90 d | > 90 d |
| sapling | ≤ 90 d | 91–365 d | > 365 d |
| tree | ≤ 182 d | 183–730 d | > 730 d |

Notes whose frontmatter `status` is `done`, `submitted` or `published` are **resting**:
`health = null` (they do not wilt). A note with a `canonical_url:` (http/https) is flagged as
having a published version. A note's **type** is its top-level folder (`''` = *Unsorted*).

### 4.4 Gardening operations (`app.js`, `ui/growth.js`)

* **Water** (`waterItem`) — appends under `## Thoughts` (created if missing):
  `- 2026-11-22: your thought` (continuation lines indented two spaces). Available from the
  card rail, the reader dock, the keyboard (`W`) and the growth sheet. (No bold markers —
  the garden *parser* tolerates `**date**`, the writer does not emit it.)
* **Graft** (`graftItem`) — picks a note (`pickNote`) and adds a `[[wikilink]]` bullet under
  `## Related` in **both** notes (reciprocal, best-effort for the target; skipped if the target
  library is read-only).
* **Prune** (`pruneItem`) — confirms, then moves the note to `Archive/` in the same library
  (under the source root) with frontmatter `pruned: <YYYY-MM-DD>` and `pruned_from: <folder|/>`.
  Offers **Undo** via **Replant** (`replantItem`), which returns it to `pruned_from` and clears
  both keys. Pruned notes leave the feed.
* **Set status / canonical URL** — `setMeta` updates frontmatter.

> Earlier docs said pruning sets `pruned: true`; it stores the **date**.

---

## 5. Feed (`feed.js`, `app.js`, `ui/card.js`) — ✅ Active

Every open or reload builds a fresh queue (`buildQueue`).

### 5.1 Queue construction

1. **Pool:** items in the chosen scope (library + folder), excluding binary `blob` kinds and
   hidden items. Filters: `all | notes | books | starred | hidden`.
2. **Inbox filter:** an export/inbox note with **zero** seeds left is dropped.
3. **Growth/type filter** (`filters.passes`): pruned notes are excluded unless asked for.
4. **On this day first:** items with a known "written" date ≥ 330 days old that falls on
   today's month/day and that were not seen in the last 24 h go to the front.
5. **Everything else:** Efraimidis–Spirakis weighted shuffle, key `u^(1/w)`, where

   `w = W_seen × W_star × M_learned × M_inbox × M_thirst`

   | Term | Value |
   |---|---|
   | `W_seen` | never seen → 4; else `min(4, 0.15 + days_since_seen/24)` (≈ 0.15 today, back to 4 after ~92 days) |
   | `W_star` | ×1.4 if starred |
   | `M_learned` | `exp(clamp(Σ facet scores × 0.5, ±0.7))` ≈ 0.5–2.0, only if learning is enabled |
   | `M_inbox` | `min(3, 1 + seeds/10)` for inbox notes, else 1 |
   | `M_thirst` | resting notes: ×1.3 if unread > 365 d, else 1. Others: `r = days / healthy_window`; `r ≤ 1 → 1`, else `min(2, 1 + 0.5(r − 1))`. Pruned = 0 |

### 5.2 Feed learning (`learn.js`) — device-local

Signals `open | star | unstar | dwell | skip | hide` adjust scores for the item's *facets*
(`src:<id>`, `dir:<id>|<top-folder>`, deeper folder, `kind:note|book`); scores are clamped to
±30 and decay ×0.98/day. Toggle and reset in Settings → App & Device → *Feed learning*; the
summary there is `learn.describe()`. Stored in `readover.learn` (not synced).

### 5.3 Card kinds (what `hydrateCard` and `appendBatch` actually render)

| Card | When |
|---|---|
| **Note** | default; a clipped preview with "Keep reading (N min)" |
| **Sectioned note** | note ≥ 220 words, not an import, with **≥ 3** sections of ≥ 8 words each at `##` headings; swipeable carousel starting at a random section |
| **Highlight** | note has extractable highlights and (it is an inbox/import, or a card is "forced", or `Math.random() < highlightMix`). Settings → *Notes with highlights*: 0.8 / 0.5 / 0 |
| **Seed** (inbox highlight) | highlight card from an export/inbox note, with a **Water** action that turns it into an insight |
| **Book** | EPUB/PDF/other e-book: cover, progress bar, "Start reading" / "Continue at N %" |
| **Connection** | every 9th card, two notes that link to each other (`linkedPairs`) |
| **Hub** | every 9th card, 50 % when both exist (else whichever exists): a note with ≥ 2 backlinks and its referrers (`hubNotes`) |
| Message cards | end of feed, empty state, "keep your notes safe" nudge, optional break suggestion (`breakAfter` 20/40 cards) |

**Memory** is not a card type. "On this day in 2023", "From 3 years ago", "Last changed N
years ago" are a *reason line* added to a normal card, from `dates.memoryLine` (date from
frontmatter → filename/Zettelkasten id → year folder → GitHub last-change).

### 5.4 Highlight extraction (`markdown.extractHighlights`)

* Blockquotes (callout headers stripped; a trailing `— source` line becomes the attribution;
  a following `<!-- readover {…} -->` anchor and the paragraphs after it become `at` and the
  user's comment).
* `==marked==` passages of ≥ 20 characters (shown as fragments with ellipses).
* List items under a heading containing *highlight / quote / excerpt / clipping*.
* Length filter 24–1400 characters; de-duplicated. KOReader and Kindle exports are parsed by
  `imports.js` (`parseImport`: KOReader Markdown, KOReader JSON, Kindle `My Clippings.txt`).

### 5.5 Scope sheet ("What to show")

Library, folder, filter radio, growth filter and type checklist (each option shows how many
notes it would match). Persisted in prefs.

### 5.6 Keyboard and gamepad

Feed (when no overlay is open and focus is not in an input): `↓`/`J`, `↑`/`K` next/previous;
`←`/`→` slide sections; `Enter`/`O` open; `E` edit (writer canvas); `S` favourite; `W` water;
`X` hide; `R` reshuffle; `N` or `+` new note; `/` search. In any view `N`/`+` opens the writer.
Global: `Ctrl/⌘+Shift+O` Observatory, `Ctrl/⌘+Shift+U` or `D` diagnostics, `Ctrl/⌘+Home`
close all overlays, `Esc` close (ignored while an input/textarea has focus, and when a
`<dialog>` is open — dialogs handle their own cancel). A gamepad poll loop runs **only while a
gamepad is connected** (D-pad/stick scroll, A open, B close, Y favourite).

---

## 6. Notes view (`ui/notes.js`) — ✅ Active

Browse by library and folder (breadcrumbs), **search** (`notes-index.search`: title/path hit
scores 10, body hit 1–6, snippet around the match; notes not yet downloaded are matched by
title only), **sort** (Folders / Newest / Oldest / Recently tended / Least tended),
**filter** (growth + type), a **Knowledge Observatory** button, and a **manage** menu with
**select mode**: select all, bulk **export as .zip** (`lib/zip.js`) and bulk **move** to another
library (`library.moveNotesBetweenSources`). The empty state links to Settings.

---

## 7. Reading, writing and knowledge

### 7.1 Note reader (`ui/reader.js`) — ✅ Active

Full-screen overlay for one note: rendered Markdown (`renderMarkdown`), image resolution
(`card.resolveImages`), wikilink navigation (a missing target offers *Create it*), per-section
and per-highlight deep links from cards, and connection panels from `notes-index.connections`
(mutual links, "Referenced in Text", "Referenced By"). Dock buttons: **Water**, **Graft**,
**Edit**. Overflow menu: Graft, Rename/move (with link rewriting, `relink.planRename`),
Prune/Replant, View on GitHub, Share via OS, **Copy for Publishing** (rich text + Markdown),
**Print / Save as PDF**, Delete. Text selection → **save as insight** (`highlight-note.js`).

**Editing:** the reader's **Edit** dock button (and `startInEditor`) calls `opts.editNote`,
which `app.openNoteItem` **always** supplies, so editing opens the **writer canvas** (§7.2) on
top of the reader (a stacked overlay) and, after saving, refreshes the reader. The reader also
contains an inline `<textarea>` editor (`startEdit`/`fitEditor`, with save/discard/link
buttons), but it is only reached when `opts.editNote` is absent, which never happens in the
running app — 🗑️ effectively dead fallback. Read-only (imported) notes are not editable. `readover://open?book=…&at=…` links inside notes jump to a book
location (`ui/reader.js` intercepts `a[href^="readover://open"]` and `.btn-jump-source`).

External files opened via the OS or share target open in an **ephemeral session** with a
**staging banner** (`ui/staging-banner.js`) offering to save into the notes home / books home.

### 7.2 Writer canvas (`ui/compose.js`) — ✅ Active

Singleton full-screen composer (`#writer-canvas`, `initCompose` → controller with `open()`).
Used for **new notes** (presets: source, folder, title, body, tags, status, quote/thought/
attribution, `sourceItem`) **and for editing an existing note** (`open({ existingItem,
onSaved })`, reached from the reader's Edit button, the feed card ⋯ menu "Edit note" and the
`E` key). **It is the only live editor.** Features:

* Title + body textarea (the body is a plain `<textarea>` — no Markdown shortcuts, no preview).
* **Accessory bar:** **Cite** (research drawer), **Graft** (inserts `[[`), **Attach image**
  (client-side WebP compression, see §7.5), **Tag**, **Folder/status** meta sheet.
* **Inline `[[` autocomplete** (↑/↓/Enter/Tab/Esc; Esc dismisses the popup).
* **Research drawer** (`#research-drawer`): searchable list of highlights and insights,
  scored by relationship to the draft (shared wikilinks 1-hop/2-hop, shared tags) with
  "Contextual bridge citations for this draft"; inserting a citation adds a blockquote and,
  on save, a reciprocal `## Related` link in the cited note (`addRelatedLink`).
* **Destination crumbs** (library · folder) with remembered status per folder.
* **Save** with **Done** or `Ctrl/⌘+Enter`; reciprocal backlinks written for grafts/citations.
  Back with unsaved changes asks to discard.
* **New notes exist from the first typed character** (RO-76): the first non-space
  character writes a real note (`local-unsent:<id>`) to this device, with a stable
  `date-title` path in the default folder (the first line names it when there is no
  title), so a background library refresh leaves it alone. A later title change does
  not rename the file. Later edits autosave like an existing note (RO-57); an empty
  note is removed before it has ever been sent, and kept once it has. The writer opens
  blank for the next new note — the old `readover.draft` is no longer written (RO-75
  migrates a legacy value).

> 🗑️ `#compose-paste` ("Paste a quote") and `#compose-include-citation` exist in the DOM but
> are hidden and unreachable; the latter is wired to toggle the drawer only if it were visible.

### 7.3 Insights and the inbox (`insights.js`, `ui/capture.js`, `ui/highlight-note.js`) — ✅ Active

An **insight** is one note per idea, created by selecting text in a book, PDF, note or export,
or from a clip. File shape:

```markdown
---
title: First words of the quote…
date: 2026-10-11 11:54 +0100
source: Atomic Habits
tags: []
---
> The quote.
>
> — Atomic Habits, Chapter 3, p. 42
<!-- readover {"book":"gh:owner/repo|books/Atomic Habits.epub","at":"epubcfi(…)"} -->

Your thought, if you wrote one.
```

The **anchor** comment lets a highlight card or the reader reopen the book at that exact
CFI/page (`app.saveBookHighlight` builds it with `store.sourceKey` so it is portable across
devices). Insights are written to `notesHome` / `highlightsFolder` (default `Highlights/`).
**Inbox** = KOReader/Kindle exports and older grouped `Highlights/<Book>.md` files: each
highlight is a *seed* until it becomes an insight (`inboxState`, `seedsOf`); inboxes drop out
of the feed when no seeds remain.

### 7.4 Book and PDF viewers — ✅ Active

* **`viewers/book.js`** (vendored foliate-js, lazy): EPUB, MOBI, AZW/AZW3, FB2/FBZ, CBZ.
  Location is saved as a CFI plus fraction (`progress.loc`/`pct`) on `relocate`. Selection →
  floating bar (**Keep** highlight / **with note** / cancel); saved highlights are stored in
  `progress.highlights` **and** written as an insight via `opts.onHighlight`.
  Contents panel, Aa appearance, A−/A+, prev/next, keyboard (`←/→/PageUp/PageDown` on
  `window`, plus inside the iframe).
* **`viewers/pdf.js`** (vendored PDF.js 4.10.38, lazy): canvas pages with a text layer,
  progress as page number + fraction, the same selection bar/insight flow, fit modes
  (`pdfFit`), appearance panel.
* **Appearance** (`ui/appearance.js`): themes **Paper, Sepia, Dark, Night** (reader-specific,
  distinct from the app's system/light/dark theme), font **serif (Literata) / sans**,
  line height compact/normal/relaxed, size 80–180 %, 68ch measure.
* **Wake lock** (`utils/wakelock.js`): `setReaderMounted(true)` is called by the book, PDF
  **and note** readers; the lock is released on unmount or when the page is hidden and
  re-acquired when visible while a reader is mounted.
* Both viewers push an overlay (`pushOverlay`) and render full-screen; back-button
  hold returns to the feed.

### 7.5 Attachments (`attachments.js`) — ✅ Active

Pasting/dropping/picking an image in a note or writer compresses it on a canvas (max 1600 px,
WebP @ 0.8), stores it under `attachmentsFolder` in the destination chosen by
`attachmentsVault` (same as the note, S3/R2, Dropbox, or this device) and inserts a Markdown
image. Image files in a library are indexed as `blob` items and are not shown in the feed.

### 7.6 Notes index and links (`notes-index.js`, `relink.js`) — ✅ Active

`entries()` builds an in-memory index (title, links, lower-cased text) from downloaded notes.
Wikilinks resolved: `[[target]]`, `[[target#heading]]`, `[[target|alias]]`, `![[embed]]`,
`[[Folder/name]]`, and Markdown links to `.md` files. Provides backlinks, outgoing links,
`connections()` (mutual / referenced-in-text / referenced-by), `related()`, `hubNotes()`,
`linkedPairs()`, full-text `search()`. `relink.planRename` computes exact string
substitutions so a rename can update other notes and be re-applied by the outbox if a note
changed remotely.

### 7.7 Markdown pipeline (`markdown.js`) — ✅ Active

Vendored **marked 15.0.12** with two extensions: `==highlight==` → `<mark>`, and
`[[target|label]]` → `<a class="wikilink" role="link" tabindex="0" data-wikilink="…">`.
Output is sanitised by vendored **DOMPurify 3.2.6** with `FORBID_TAGS: ['style','form','input']`;
links get `target="_blank" rel="noopener noreferrer"`; `<pre>`/`<table>` get `tabindex="0"`.
Because `input` is forbidden, GFM **task-list checkboxes are stripped** (the `.prose
input[type=checkbox]` CSS is therefore inert). `parseNote` also computes title, word count,
reading minutes, highlights and the `imported` flag.

### 7.8 Knowledge Observatory (`observatory.js`, `ui/observatory.js`) — ✅ Active

A tall `<dialog>` (opened from the Notes view or `Ctrl/⌘+Shift+O`), four tabs:
**Macro Garden** (maturity), **Graph Topology** (orphans, bridges, longest chain),
**Literature Harvest** (per-book insight counts from `progress` and `thumbs`),
**Domain Landscape** (tag/topic distribution and co-occurrence). Metrics come from
`getObservatoryMetrics()` over `entries()`, `garden()`, items, progress and thumbs.

### 7.9 Shelf (`ui/shelf.js`, `covers.js`) — ✅ Active

Grid of books (anything not a note or image blob) from all libraries: *reading* first (by
last progress), then the rest by title. Covers are extracted lazily (EPUB cover / PDF first
page via `covers.getCover`) with an `IntersectionObserver`. File picker accepts `.epub,.pdf`
and ingests via `saveBookToVault`. Per-book menu: details (size, cache state, corruption
warning), move between libraries (single and bulk), evict the local copy, delete permanently,
storage breakdown, clear all book caches.

---

## 8. Clips, share and file handling

### 8.1 Share target and OS file handling — ✅ Active

* `manifest.json` declares `share_target` (POST, multipart: `title`, `text`, `url`, files
  `.epub/.pdf/.md/.markdown/.txt`) and `file_handlers` (same types).
* The **service worker** intercepts the POST. A shared **file** is staged in IndexedDB
  (`blobs`: `session:share|<name>` and legacy `shared:<name>`) and the client is redirected
  (303) to `./?share-received=<name>`; `boot()` reads and deletes the blob and calls
  `handleExternalFile`. Shared **text/URL** is turned into a Markdown file (`# title`, text,
  url) named `<slug>.md` and goes the same route.
* `window.launchQueue` consumer (`initFileLaunchHandler`) opens files launched from the OS.
* `handleExternalFile` accepts `.md/.markdown/.txt` (note session) and
  `.pdf/.epub/.mobi/.azw3/.azw/.fb2/.cbz` (book session), each with a staging banner.
* Manifest **shortcuts:** *New Note* (`?action=new-note`), *Search* (`?action=search`) and
  a Shelf shortcut (`?action=shelf`) handled in `boot()`.

> ⚠️ **Share-sheet text does not reach the capture sheet.** `clip.js` and the Settings
> "On Android" text describe *Share → Readover* delivering `?title&text&url` and opening the
> capture sheet. But the manifest's `share_target` is `POST`, which the service worker turns
> into a staged Markdown note (above), so a shared selection opens as a note in staging mode,
> not as a clip. `clipFromLocation` only triggers for `#clip…` or a **GET** with `text`/`url`.

### 8.2 Clip capture (`clip.js`, `ui/capture.js`) — ✅ Active (via URL)

Opening `…/#clip?text=…&url=…&title=…` (or `?text=…&url=…` as a GET) is detected at boot,
the address is cleaned, and the **capture sheet** opens after the feed loads. The sheet turns
a quote + source + your thought into an insight (title, optional links to related notes,
saved under the notes/highlights folder), adding a text-fragment link (`passageUrl`, `#:~:text=`) to
the source page. Ways in:

* **Bookmarklet** (`clip.bookmarkletCode`, Settings → App & Device → *Clip from anywhere*):
  sends the **selected text** (≤ 6000 chars), page URL and title.
* **iOS Shortcut:** a URL built from the same `#clip?text={text}&url={url}` pattern; Settings
  shows steps and a copy button (see the `readover://` note in §1.2).
* **Pasting:** `capture.pasteClip` exists but is unreferenced; the "Paste a quote" button is
  hidden (§7.2). Practically, only the URL routes above are live.

### 8.3 Orphaned article clipper — 🗑️

`ui/clip.js` ("Save an article"), `articles.js` (Readability + Turndown, page → Markdown),
and the vendored `readability-0.6.0/`, `turndown-7.2.4/`, `turndown-plugin-gfm-1.0.2/` are
**not imported by any live module**: `ui/clip.js` is imported by nothing and `initClip` is
never called; `articles.js` is imported only by `ui/clip.js`; `lib/vendor.loadArticleTools`
is called only from `articles.js`. They are still listed in `sw.js` `SHELL` and counted by
the tests. The whole-page bookmarklet inside `ui/clip.js` is **not** the one in Settings
(that one is `clip.js`, selection only).

---

## 9. PWA & Service Worker (`sw.js`) — ✅ Active

* **Caches:** `readover-shell-v4.0.0` (59 listed shell files + `./`) and
  `readover-vendor-v2` (precaches only `marked`, `dompurify`, Literata Latin). Other vendored
  libraries (PDF.js, foliate-js, fonts) are cached **on first use**, cache-first
  (`/vendor/` paths). Old `readover-*` caches are deleted on activate.
* **Shell strategy:** **network-first** with `cache: 'no-cache'` revalidation; if the network
  doesn't answer within `NETWORK_TIMEOUT` the cached copy is used, and the SW stays in a
  cached-first "slow" mode for `SLOW_BACKOFF`. It is not stale-while-revalidate.
* **Updates:** `install` does **not** call `skipWaiting()`, so a new worker installs but waits;
  `activate` still runs `clients.claim()`. The update flow lives in `src/sw-update.js` (wired
  from `app.js`): a waiting or newly installed worker shows the banner (`#sw-update-banner`),
  and only a tab where the user taps **Update now** sends `SKIP_WAITING` and reloads on the
  following `controllerchange`. Every other tab keeps running, even though the worker changed.
  Before sending `SKIP_WAITING`, `Update now` checks for unsaved writing (an open textarea or
  `contenteditable` with text, or a writer title with text) and, if there is any, shows a
  `toast` and does nothing else. A first visit does not reload itself. The version string is
  `src/version.js`, which must be bumped by hand together with the `SHELL_CACHE` name.
* **Layout:** `100dvh`, `env(safe-area-inset-*)` throughout, a
  `@media (display-mode: window-controls-overlay)` block, `display_override`
  `["window-controls-overlay","standalone"]`, maskable PNG icons, `.nojekyll` for Pages.

---

## 10. Settings, setup and diagnostics

* **Settings** (`ui/settings.js`, four tabs): **Sources & Sync** (connected libraries, add
  GitHub / Dropbox / WebDAV / S3-R2 / local folder / import files, data-home & sync-now),
  **Garden** (storage hierarchy: notes home & folder, books home & folder, attachments
  destination, highlights folder), **Reading & Export** (theme, highlight mix, break
  suggestion, share/copy/print test cards, iOS shortcut card), **App & Device** (clip-from-
  anywhere help, feed learning, storage info, *Remove downloaded books*, *Forget what I've
  seen*, diagnostics, keyboard help, version).
* **Setup** (`ui/setup.js`, "Keep your notes safe"): guides creating a private GitHub repo and
  token and moves device-only notes into it. A nudge card appears in the feed when there is a
  device source, **no writable GitHub source**, and the device holds ≥ 10 notes (or ≥ 3 with the
  oldest older than 3 days); it can be snoozed for 7 days (`shouldNudge`/`snoozeNudge`).
* **Diagnostics** (`ui/diagnostics.js`, `Ctrl/⌘+Shift+U|D` or Settings): in-browser checks —
  IndexedDB stores, persistent storage, quota, SW cache version, book ingestion and path
  sandboxing, locator frontmatter, WebP compression, accessibility audit; stress tests
  (20 MB blob, cache-cleaner isolation, hostile-path matrix, BroadcastChannel round-trip,
  outbox serialisation). **There is no OPDS check** despite the descriptive text.
* **Boot error trap** (`initBootErrorTrap`) shows a startup notice for fatal early errors and
  filters benign `ResizeObserver` errors; detached once boot completes.

---

## 11. Security notes (as built)

* Source credentials (GitHub PATs, Dropbox tokens, WebDAV passwords, S3 secrets) are stored
  **in plaintext in `localStorage`** (`readover.sources`, `readover.token`). Rendered Markdown
  is sanitised (§7.7) specifically to stop script access to them.
* Dropbox uses PKCE (no client secret) but requires the user's own App Key.
* WebDAV/S3 depend on the server's CORS policy; there is no proxy (the `corsProxyUrl` pref is
  unused, §3.2).

---

## 12. Vendored libraries (`vendor/`, see `vendor/README.md`)

| Folder | Used by | Status |
|---|---|---|
| `marked-15.0.12` | `markdown.js` | ✅ precached |
| `dompurify-3.2.6` | `markdown.js` | ✅ precached |
| `pdfjs-4.10.38` | `lib/vendor.loadPdfJs` | ✅ lazy, cached on first use |
| `foliate-js-78914ae` | `lib/vendor.loadFoliate` | ✅ lazy |
| `literata-5.2.5` | `appearance.js`, `style.css`, `book.js` | ✅ (Latin normal precached) |
| `readability-0.6.0`, `turndown-7.2.4`, `turndown-plugin-gfm-1.0.2` | `articles.js` only | 🗑️ orphaned (§8.3) |

---

## 13. Quality assurance

`npm test` runs, in order: `lint-no-undef.js` → `lint-css.js` → `test-pwa-capabilities.js` →
`test-interactive-views.js` → `test-cold-boot.js` → `test-full-suite.js`. **All pass at HEAD.**

| Script | What it does |
|---|---|
| `lint-no-undef.js` | Acorn scope analysis over `src/**` **and `sw.js`** (57 files): no undeclared identifiers |
| `lint-css.js` | CSS bracket/block balance and safe-area/viewport checks |
| `test-pwa-capabilities.js` | manifest, wake-lock lifecycle (mocks), safe-area rules, share-target handling |
| `test-interactive-views.js` | hand-written DOM mock: modal stack, hit-boxes, reader dock, hold-to-escape |
| `test-cold-boot.js` | hand-written DOM + IndexedDB mock: boots `app.js`, then runs **10 numbered exercise passes** (feed, shelf, notes, reader/edit, error trap, …) and fails on any unhandled error |
| `test-full-suite.js` | **11 tests**: scoping, prose hierarchy, reciprocal links, hostile paths, book vault, outbox serialisation, DOM/ARIA, CSS/dvh, SW shell (58 assets) & eviction, manifest & module linkage, **AST linkage (57 modules, 454 static + 40 dynamic imports)** |

`npm test` also runs `test-make-note-flow.js`, `test-observatory.js` and three Python
static text/structure checks (`test-notes-refinement.py`, `test-observatory-refinement.py`,
`test-pwa-file-handling.py`); all pass. `test-notes-refinement.py` used to hang because it
launched the VS Code binary instead of `node` for its syntax check; that is fixed.
`npm run test:ast` (`test-ast-linkage.js`) can still be run on its own.

No real-browser or end-to-end tests exist. The DOM mocks verify control flow and wiring, not
CSS layout, touch gestures, iframes (EPUB rendering) or real IndexedDB/Service Worker
behaviour. `jsdom` is installed but unused.

---

## 14. Unreferenced exports (candidate dead code)

Exports with **no reference anywhere in `src/`** (checked by name). Items marked † are used
only by a test file.

`library.hasOfflineCopy`, `library.saveAcquiredBook`, `library.appendToFile`,
`sources/local.writeFile`, `sources/local.getText`, `store.getState`, `store.setSource`,
`store.deleteSource`, `sync.readRemote`, `ui/capture.pasteClip`, `ui/clip.initClip`,
`articles.isArticle`, `markdown.splitFrontmatter`, `notefile.ARCHIVE_FOLDER`,
`insights.notesRoot`†, `clock.resetForTests`†, `ui/overlay.getOverlayCount`†,
`utils/wakelock.getWakeLockSentinel`†.

Whole modules that are dead: `ui/clip.js`, `articles.js` (§8.3).

---

## 15. Related documents

* [`README.md`](README.md) — user-facing overview.
* [`DESIGN_NOTES.md`](DESIGN_NOTES.md) — design rationale.
* [`docs/REVIEW.md`](docs/REVIEW.md) — October 2026 review of the v2 → v3/v4 refactor
  (note the update-reload claim in §9 above differs from current code).
* [`docs/architecture-spec.md`](docs/architecture-spec.md) — *draft target architecture* (sync, merge, index,
  lineage, providers). Nothing in it is implemented.
* [`docs/writer-workspace-spec.md`](docs/writer-workspace-spec.md) — *planned* (unbuilt) Markdown
  preview, editor helpers and dual-pane workspace. Nothing in it is implemented:
  `src/ui/editor-helpers.js`, `src/ui/workspace.js`, `#writer-preview` and `#split-workspace`
  do not exist.
