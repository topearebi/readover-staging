# Specification: Writer Safety, Markdown Preview & Companion Workspace

**Document version:** 3.0.0 (revised after a code audit)
**Status:** Draft for owner review. **Nothing in this document is implemented.**
`src/ui/editor-helpers.js`, `src/ui/workspace.js`, `#writer-preview` and `#split-workspace` do not exist.
**Audited against:** HEAD `fe00bb3` (v4.0.0), 2026-11-22
**Supersedes:** v2.1.0 (Antigravity draft + Codex review). Reviewer model names in that header were not
verifiable and are dropped. See §0 for what changed and why.
**Companion doc:** [`spec.md`](../spec.md) describes the system as built; claims about current behaviour
below are cited as `file:line` against that code.

---

## 0. What changed from v2.1 and why

| v2.1 said | Audit found | Consequence in this revision |
|---|---|---|
| Phase 1 starts with preview + shortcuts | The writer **loses unsaved work today** on browser/Android Back, and double-saves on a repeated `Ctrl+Enter` (§1.2) | New **Phase 0: safety fixes**, a prerequisite for everything else |
| Draft recovery for existing notes in `localStorage` | Plausible, but essays in a split view are the large-document case; sync `localStorage` writes and a 5 MB cap are poor fits | Drafts move to an **IndexedDB `drafts` store** (DB v3) |
| `embedded: true` mode for `openBook/openPdf/openNote/openWriterCanvas` | Each viewer owns the `<body>`: appends its root to `document.body`, registers `pushOverlay`, toggles `has-reader` and tab-bar `aria-hidden`, binds `window` key handlers and `window` resize. The writer is a **singleton bound to fixed element IDs**. A general container mode is a rewrite of four modules | Recommend **docking**: reparent the existing writer into the viewer's overlay (§4). Embedded-mode refactor kept as an alternative, not the plan |
| Multi-line quote handling is critical | Both viewers collapse selected text to one line (`replace(/\s+/g,' ')`, `book.js:291`, `pdf.js:376`) | Multi-line handling only matters for note-pane selections |
| New citation format `> text / > — [[Book]], loc` | The app already has **two** citation formats (`insights.insightBody`, `compose.insertCitation`). A third makes quotes inconsistent and loses the reopen-at-passage anchor | **Reuse one shared quote builder** (§4.5) |
| `Ctrl+P`, `Ctrl+H`, `Ctrl+Shift+C`, `Ctrl+Alt+←/→` | These collide with print, history, devtools and desktop workspace switching | Reduced, conflict-checked shortcut set (§3.3) |
| Auto-closing `[`, `(`, `"`, `` ` `` | Collides with the existing `[[` autocomplete (`[[]]` → `[[Title]]]]`) and with mobile IMEs | Off by default; wrap-selection only (§3.4) |
| "Existing notes are edited in the reader" (reviewer assumption, later corrected) | `app.js:804` always passes `editNote`, so the reader's Edit button opens the **writer canvas**; the reader's own `<textarea>` is a dead fallback | Phase 1 targets `compose.js` only |
| Dual-reader (note ↔ note) workflow | A stacked reader already works (§4.7); low value for the cost | Dropped to a non-goal |
| Tests described, not specified; relies on a DOM mock | Mocks cannot verify layout, touch, iframes (`spec.md` §13) | Adds a real-browser smoke tier (§7) |

---

## 1. Problem statement (verified)

### 1.1 What the writer is today (`src/ui/compose.js`, 1133 lines)

* One **singleton** (`initCompose`, `compose.js:56`) bound to fixed IDs in `index.html:833–890`
  (`#writer-canvas`, `#writer-body`, `#writer-accessory-bar`, `#research-drawer`, …).
* The **only live editor** for new notes *and* existing notes (`open({existingItem})`;
  reached from the reader's Edit button, the card ⋯ menu and the `E` key). The reader's
  inline `<textarea>` (`reader.js:582`) is only reachable when `opts.editNote` is absent, which
  never happens in the app.
* A plain `<textarea>` body: no preview, no Markdown shortcuts, no list continuation.
  Features it already has: `[[` autocomplete (`compose.js:660–810`), research drawer with
  scored citations (`:339–600`), image attach/compress, tag/folder/status meta, reciprocal
  `## Related` links on save, `Ctrl/⌘+Enter` save.
* It is an **overlay** (`pushOverlay`, `compose.js:1094`). `pushOverlay` marks every other
  `<body>` child `inert` (`overlay.js:62`), so while it is open the reader or book beneath it
  cannot be used. That is the "context-switching" friction.
* Editing from a reader stacks overlays: reader → writer. **Done** returns to the reader and
  refreshes it (`app.js:804–818`). That is the "save-and-review loop".

### 1.2 Defects that must be fixed before adding features

| # | Defect | Evidence | Impact |
|---|---|---|---|
| D1 | **Browser/Android Back discards the writer without asking.** The Back *button* checks `isDirty()` (`compose.js:175`), but `popstate` calls `top.close()` directly (`overlay.js:5–9`); the same applies to `closeAll()` (`Esc` on a non-input target, `Ctrl+Home`, hold-Back) | `overlay.js`, `compose.js:1094` | An essay in progress is lost. New notes survive via `readover.draft`; **edits to existing notes do not** |
| D2 | **Save is re-entrant.** `Done` is disabled during a save (`compose.js:842`) but the `Ctrl/⌘+Enter` path calls `handleDoneSave()` directly (`:968`) | | Two quick presses can create two notes (`newNotePath` existence check races) or two commits |
| D3 | **No draft for existing notes** — `triggerAutoSave` returns early when `currentExistingItem` or `activeSourceItem` (`compose.js:182`) | | A crash or tab discard loses edits |
| D4 | **Saves overwrite without a conflict check against what was opened.** The outbox's `baseSha` is taken from the item *at save time* (`outbox.queueWrite`, `outbox.js:70`), not at open time | | If a sync or another tab updates the note while the writer is open, the save silently replaces that newer version; the conflict-copy safety net only covers changes that land *after* the save is queued |
| D5 | **Frontmatter is rebuilt** on save of an existing note (`buildFrontmatter({...oldMeta, title, status, tags})`, `compose.js:865`) | | Key order/formatting/comments in frontmatter can change. Acceptable but should be documented and tested |
| D6 | **Text inserted with `value =` or `setRangeText` clears the native undo stack** (`attachments.insertAtCursor`, `attachments.js:191`; `chooseAutocomplete` uses `setRangeText`) | | `Ctrl+Z` after a link/image/citation insert does nothing useful |
| D7 | `autoResize()` sets `height:auto` then `scrollHeight` on **every input** (`compose.js:123`) | | Layout thrash on long essays; caret-scroll handled by the outer `.writer-scroll`, so preview scroll sync must use that container |

### 1.3 Friction the feature targets

1. **Save-and-review loop:** to see rendered Markdown you must save, return to the reader, and
   re-open Edit.
2. **Research needs two surfaces:** to write about a book you open the book, leave, open the
   writer, and cannot see both. The research drawer cites *highlights and notes*, not the live
   text of a book.

### 1.4 Goals / non-goals

**Goals**
* Never lose writing (Phase 0).
* In-place Edit ↔ Preview using the **same renderer as the reader**.
* Conventional Markdown ergonomics in a plain `<textarea>`.
* Read a book/PDF/note and write beside it, with one-tap quote insertion.

**Non-goals**
* WYSIWYG, `contenteditable`, or a vendored editor (CodeMirror/ProseMirror). The zero-build,
  vendored-only constraint and mobile IME reliability favour the native `<textarea>`.
* Collaborative editing; Markdown tables UI; spell/grammar tooling.
* A note ↔ note "dual reader" (use the existing stacked reader, §4.7).
* New runtime dependencies. (A dev-only browser-test dependency is proposed in §7.)

---

## 2. Phase 0 — Writer safety (prerequisite, independent of the rest)

> **Superseded (2026-12-21).** This section predates decision
> [`0005-notes-autosave.md`](decisions/0005-notes-autosave.md) and the approved
> [`specs/writer-safety.md`](../specs/writer-safety.md), which replace §2.1, §2.3
> and §2.4 below. Notes autosave to this device (no Save/Discard prompt, no
> `drafts` store, no `DB_VERSION` bump); leaving never loses text; and a source
> change keeps both versions as a conflict copy rather than offering an
> Overwrite choice. Read the brief, not this section.
>
> **RO-76 (2026-12-21):** a new note is a real note from the first typed
> character, with a stable `date-title` path in the default folder (the first
> line names it when there is no title); the writer opens blank for the next new
> note and no longer writes `readover.draft` (RO-75 migrates a legacy value).

### 2.1 Close guard on the overlay stack (fixes D1)

> **Superseded by decision 0005 and RO-55/RO-72:** the writer no longer asks to
> discard; leaving saves the text (see the §2 banner).

Extend `pushOverlay(close, { element, opener, canClose })` with an optional
`canClose(): boolean | Promise<boolean>`.

* `popstate`: before `top.close()`, if `top.canClose` exists and returns false, **cancel the
  navigation** by re-pushing the history state (`history.pushState({readover: stack.length}, '')`)
  and return without popping.
* `requestClose` and `closeAll()` consult `canClose` for every entry from the top down and stop at
  the first refusal.
* The writer supplies `canClose = () => !isDirty() || confirmDiscard()`. `confirm()` is
  acceptable (the Back button already uses it); a three-way dialog (Save / Discard / Keep editing)
  is preferred and can reuse `ui/sheet.js`.
* Applies uniformly to Android Back, browser Back/swipe, Escape-closes-all, `Ctrl/⌘+Home`,
  hold-Back and programmatic `closeAll()` (e.g. opening another item from the feed).

*Edge:* `popstate` fires after the browser has already moved; re-pushing restores the entry but
the visible forward/back cursor can differ by one step in some browsers. Verify on Chrome
Android, Safari iOS and desktop Chrome/Firefox.

### 2.2 Save lock (fixes D2)

An `isSaving` flag in `handleDoneSave` (early-return if set; cleared in `finally`). `Done`,
`Ctrl/⌘+Enter`, and the future workspace "Save" all route through the single guarded function.

### 2.3 Drafts for every note (fixes D3)

> **Superseded by RO-76:** there is no `drafts` store; a new note is written on
> this device from the first typed character, and `readover.draft` is no longer
> written (see the §2 banner).

**Drafts are not autosave-to-the-note.** The draft is a private recovery copy in IndexedDB; the note file itself (and
its GitHub commit / cloud upload) changes only on **Save/Done**, so the user never has to save "at intervals" to
avoid losing work, and a half-finished essay never reaches the repo. Add a visible state next to the title:
*Saved* / *Unsaved changes* / *Draft saved locally*. Autosaving into the note itself is deliberately not planned:
every autosave would be a GitHub commit (the outbox folds only *unsent* edits) and would publish unfinished text
to synced devices.

* Add an IndexedDB store **`drafts`** (`keyPath: 'key'`, index `sourceId`). Bump
  `DB_VERSION` to **3** with an `oldVersion < 3` upgrade step in `store.js`; add `drafts` to
  `purgeSource`'s table list; update the diagnostics "IndexedDB 7 Stores" test and message
  (`ui/diagnostics.js`) to the new count.
* Key: the note's `sourceId|path` for existing notes; the literal `new` for the single
  new-note draft (migrate the current `readover.draft` localStorage value on first read, then
  delete it).
* Record: `{ key, sourceId, title, body, tags, folder, status, baseSha, savedAt }`. Debounced
  (600 ms) and flushed on `visibilitychange: hidden` and `pagehide` (the only reliable events
  on mobile).
* Lifecycle: deleted on successful save and on explicit Discard; **never** deleted by
  `closeCanvas()` alone.
* Restore: opening a note that has a draft whose `savedAt` is newer than the note's last change
  prompts *"Restore unsaved changes from <time>?"* (Restore / Discard / Open saved version).
* Clear any pending debounce timer on save/discard so a stale callback cannot recreate a draft.

### 2.4 Open-baseline conflict check (fixes D4)

> **Superseded by decision 0005 and RO-81:** a conflict keeps both versions as a
> copy and never interrupts (see the §2 banner).

* On `open({existingItem})` record `baseSha` (the item's `sha` when opened, ignoring
  `local:` shas as `outbox` does).
* On save, re-read the item. If its `sha` differs from the recorded `baseSha` **and** the text
  differs from what was loaded, do not overwrite silently: offer *Save as copy* (reuse
  `outbox.conflictPath` naming) / *Overwrite* / *Review* (opens the current version in a stacked
  reader).
* While the writer is open, listen for `readover:notes-changed` and the `BroadcastChannel`
  `note-updated` message; if the open note changed, show a non-blocking banner in the writer
  ("This note changed elsewhere. Your edits are kept; you'll be asked how to save.") — never
  replace the textarea contents automatically.

### 2.5 Undo-preserving insertion (fixes D6)

One shared `applyEdit(textarea, {value?, start, end, insert})` helper (used by Phase 1 helpers,
autocomplete, image insertion, citation insertion):

1. Select the range to replace.
2. `document.execCommand('insertText', false, insert)` — the only cross-browser way to keep
   the native undo stack in a `<textarea>` (deprecated but universally supported, including
   Firefox ≥ 89 for `<textarea>`).
3. If it returns `false`, fall back to `setRangeText(insert, start, end, 'end')` and dispatch a
   synthetic `InputEvent('input', {inputType:'insertText', data: insert, bubbles:true})`.
4. Restore the intended selection explicitly (`setSelectionRange`).

### 2.6 Phase 0 acceptance tests

* Dirty writer + `history.back()` → still open, draft present.
* Dirty writer + `closeAll()` → confirmation; *Keep editing* leaves it open.
* Two synchronous `handleDoneSave()` calls → exactly one note created / one outbox entry.
* Existing-note edit, kill the page, reload, reopen → restore prompt offers the edit.
* Note changed (sha bumped) while writer open → save prompts instead of overwriting.
* `Ctrl+Z` after autocomplete/image/citation insert undoes the insertion (real browser).

---

## 3. Phase 1 — Markdown authoring and in-canvas preview

### 3.1 Scope boundaries

Applies to `#writer-body` in `compose.js` only. The reader's dead inline editor is **not**
extended; it should be deleted (or at minimum left untouched) so there is one editor to maintain.

### 3.2 Editor helpers — `src/ui/editor-helpers.js` (new, truly pure)

Pure functions over `{ value, start, end }` returning `{ value, start, end } | null` (null = "do
nothing, let the browser handle the key"). No DOM, so they are unit-testable in plain Node.
A thin `applyEdit` (§2.5) turns a result into a real, undoable edit.

```js
export function wrapSelection(s, before, after = before, placeholder = '');
export function toggleLinePrefix(s, prefix);          // '> ', '- ', '- [ ] '
export function cycleHeading(s);                       // none → # → ## → ### → none
export function continueList(s);                       // Enter handling
export function indent(s, { dedent = false });         // Tab / Shift+Tab on list lines / selections
export function insertLink(s, { wiki = false });
```

### 3.3 Keyboard shortcuts (conflict-checked)

Only chords that are conventional in editors **and** overridable in a page are bound.
Everything else is a toolbar chip, not a hotkey.

| Chord | Action | Notes |
|---|---|---|
| `Ctrl/⌘+B` | Bold `**…**` | |
| `Ctrl/⌘+I` | Italic `*…*` | |
| `Ctrl/⌘+K` | Link `[text](url)`; with Shift or on `[[`, wikilink | Overrides browser omnibox focus; preventDefault is honoured in page |
| `Ctrl/⌘+Enter` | Save (existing) | |
| `Alt+P` (match `e.code === 'KeyP'`, so macOS ⌥ works) | Toggle Edit/Preview | Replaces v2.1's `Ctrl+P` (print) |
| `Tab` / `Shift+Tab` | Indent/outdent list line or selection | Only when the autocomplete popup is closed. **Accessibility:** a Tab trap is a WCAG 2.1.2 concern; provide `Esc` then `Tab` to leave the field, and a setting "Tab moves focus" |

Dropped from v2.1 because they collide: `Ctrl+P` (print), `Ctrl+H` (history),
`Ctrl+Shift+C` (devtools), `Ctrl+Shift+.`, `Ctrl+Alt+←/→` (workspace switch on many Linux
desktops). Highlight `==`, inline code, quote and task toggles are **toolbar chips**.
*Verification required:* run the table in Chrome, Firefox, Safari, and an installed PWA window
(ChromeOS especially), on Windows/macOS/Linux.

### 3.4 Event precedence, IME and auto-pairing

Order on `keydown` in `#writer-body`:

1. **IME:** return if `e.isComposing` **or** `e.keyCode === 229` (Safari fires a post-composition
   `keydown` with `isComposing === false`). Also ignore `beforeinput` with
   `inputType === 'insertCompositionText'`.
2. **`[[` autocomplete popup** (exists): exclusive owner of Enter/Tab/↑/↓/Esc while open
   (`compose.js:784`).
3. **List/format helpers.**
4. Native input.

**Auto-pairing is off by default** (pref `editorAutoPair`, device-local). When on it applies only
to: wrapping a non-empty selection with `*`, `_`, `` ` ``, `==`, `(`, `[`, `"`; it never inserts a
closing partner for an empty cursor. Reason: auto-closing `[` produces `[[]]` when the user types
`[[`, after which `chooseAutocomplete` (`compose.js:770`, replaces from trigger to caret with a
full `[[…]]`) leaves a stray `]]`; and mobile IMEs/autocorrect handle paired characters
inconsistently.

### 3.5 List and block continuation (`Enter`)

* Bullets `- `, `* `, `+ `; ordered `N. ` (increment; **no renumbering** of following items);
  tasks `- [ ] ` / `- [x] ` (new item unchecked); blockquote `> ` (including callout bodies; the
  `> [!quote]` header line itself does not repeat).
* Caret mid-item: text after the caret moves to the new item with the marker.
* **Empty item** (marker only): remove the marker (exit the list).
* Preserve indentation. Do nothing inside fenced code blocks (track ```` ``` ```` parity above
  the caret).
* All via `applyEdit` so one `Ctrl+Z` undoes one continuation.

### 3.6 Preview

* **DOM:** `<div class="writer-preview prose" id="writer-preview" hidden tabindex="-1"
  role="region" aria-label="Rendered preview">` as a sibling of `#writer-body` inside
  `.writer-measure`. The textarea is **hidden, not removed**, so caret, selection, scroll and
  undo history survive the toggle.
* **Toggle:** a two-button group `Edit | Preview` using `aria-pressed` (not tabs, because both
  views share one panel), in the header actions, plus `Alt+P`. Announce the change through the
  existing status live region (`#writer-status`).
* **Renderer:** the same `renderMarkdown()` (`markdown.js:50`) the reader uses, fed the title as an
  `<h1>` plus the body (frontmatter is never shown). Debounce 150 ms **only while Preview is
  visible**; render once on entering Preview.
* **Wikilinks:** delegate `click` and `Enter` on `[data-wikilink]` exactly as the reader does
  (`reader.js:395`), calling `findByLink` and opening the target in a **stacked reader** via
  `app.openItem` (works today: the writer becomes inert beneath it and keeps its state; closing
  the reader returns to the writer).
* **Images:** call `resolveImages(previewEl, pseudoItem)` with
  `{ sourceId: currentSourceId, folder: currentFolder, path }` and keep the returned cleanup;
  revoke object URLs on each re-render and on dispose (`card.js:442` returns that function).
* **Task checkboxes:** DOMPurify is configured with `FORBID_TAGS: ['input', …]`
  (`markdown.js:54`), so GFM task items render **without** a checkbox in both the reader and
  the card today. Fix at the renderer, benefiting all views: a marked `checkbox` renderer
  override emitting `<span class="task-box" role="img" aria-label="done|not done"></span>`
  (glyph via CSS), and remove the inert `.prose input[type=checkbox]` rule
  (`style.css:506`). Add a regression test.
* **Escape:** the global handler ignores Escape when focus is in an input/textarea
  (`app.js:1424`) but **not** when it is on the focusable preview region, where it would call
  `closeAll()`. The preview's own `keydown` handles `Escape` → switch to Edit, focus the
  textarea, `stopPropagation()`. (Window bubble listener, so this is sufficient; add a test that
  asserts the order.)
* **Scroll continuity:** `.writer-scroll` is the scroller (`index.html:849`). Mapping by
  percentage drifts on mixed content, so map by **nearest preceding heading**: on Edit→Preview,
  find the last `#…` line above the caret/top-visible line and scroll the matching rendered
  heading into view; fall back to proportional scroll when there are no headings.
* **Print:** `.writer-canvas` is already `display:none` in print CSS (`style.css:4840`); the
  preview is not printable. Out of scope.

### 3.7 Toolbar

The bar (`#writer-accessory-bar`) already holds Cite, Graft, Image, Tag and Folder
(`index.html:857`). Adding eight more chips there overflows narrow screens. Instead:

* Add a **second, horizontally scrollable formatting rail** above the existing bar:
  `H` (cycle), `B`, `I`, `==`, `•`, `☑`, `❝`, `</>`.
* Every chip: ≥ 44×44 px target; `pointerdown`/`mousedown` `preventDefault()` so the textarea
  keeps focus and selection (otherwise the mobile keyboard closes on tap); `aria-label` and
  tooltip text carry the shortcut where one exists.
* The viewport meta already has `interactive-widget=resizes-content` (`index.html:6`), so the
  canvas shrinks with the virtual keyboard; verify the rail stays above it on iOS Safari
  (which ignores that hint) using `visualViewport`.

### 3.8 Performance

* Replace the per-input `height:auto/scrollHeight` reflow (D7) with CSS
  `field-sizing: content` where supported (`@supports`), keeping the current function as the
  fallback.
* Never render the preview while hidden; cap preview re-renders at one per animation frame.

### 3.9 Phase 1 acceptance

Pure-helper unit tests (Node, no DOM) for every function and edge case in §3.5; DOM tests for
precedence (IME beats autocomplete beats helpers); real-browser checks for undo, caret
retention across toggle, mobile keyboard and Escape.

---

## 4. Phase 2 — Companion workspace

### 4.1 Options considered

| Option | Description | Cost / risk |
|---|---|---|
| **A. Generic embedded mode** (v2.1) | `openBook/openPdf/openNote/openWriterCanvas` accept `{container, embedded}`; a new `workspace.js` hosts two panes | High. Four modules own `<body>`, history, `window` listeners and global classes. The writer needs refactoring from singleton-by-ID to instances |
| **B. Docked writer** (recommended) | Keep the viewer's overlay as the **single overlay**; **reparent the existing singleton writer element** into a dock slot inside the viewer's root. The viewer is the left pane; the writer is the right | Low–medium. Viewers need one small option; the writer needs a dock/undock path, not a rewrite |
| C. Picture-in-picture "quote tray" | Keep stacked overlays; add a tray of quotes collected while reading, inserted later | Lowest, but not simultaneous reading/writing |

**Recommendation: B**, with C's "Insert quote" concept as the bridge. The singleton is an
advantage here: only one writer can exist, which also makes the same-note guard trivial.

### 4.2 Architecture (Option B)

* **Host = the source viewer's overlay root** (`.reader` in `book.js`, `pdf.js`, `reader.js`).
  It already owns history, inertness, Escape/hold-Back and teardown. `pushOverlay`'s `inert`
  logic only affects *other* body children, so the docked writer inside the root is **not inert**.
  (This also removes v2.1's need for a new `#split-workspace` overlay.)
* **Viewer option:** `opts.dock = { slot?: HTMLElement, onQuote?: (q) => void }`. When the user
  taps **Write** in the viewer bar, the viewer creates a `.dock-slot` beside its stage, calls
  `compose.openDocked(slot, presets)` and supplies `onQuote` to its selection bar (§4.5).
* **Writer dock path (`compose.js`):**
  * `openDocked(slot, presets)`: `slot.append(canvas)`, `canvas.classList.add('is-docked')`,
    skip `pushOverlay` and `has-writer`, record `dockHost`, otherwise reuse `open()`.
  * `undock()`: move `canvas` back under `<body>`, remove `is-docked`.
  * CSS: `.writer-canvas.is-docked { position: relative; inset: auto; height: 100%; animation: none; z-index: auto }`.
  * Public controller additions: `insertAtCursor(text)`, `isDirty()`, `currentKey()`,
    `isDocked()`. These are the only surface the viewer needs.
* **Closing:** the viewer's close path calls the writer's `canClose` (§2.1) when docked: *Save /
  Discard / Keep editing*. Saving from a docked writer leaves the viewer and the writer open (§8, decision 3).
* **Research drawer:** at ≥ 1024 px it is a 420 px right side panel (`style.css:1658`); inside a
  ~50 % pane it would cover the editor. When docked, use the bottom-sheet variant (a
  `.is-docked` override) and size it from the pane, not the window.

**Why not reparent for the dual-reader or writer-first flows?** Writer-first (open the writer,
then pull a book up beside it) would need the writer to host viewers: that *is* Option A.
Out of scope for this phase; stated as a limitation.

### 4.3 Layout and responsiveness

* **Wide (≥ 1024 px, matching the existing breakpoints in `compose.js:592` and `style.css:1658`):**
  CSS grid `[source] [splitter] [writer]`, default 55/45, min pane 320 px. Ratio stored as a
  device-local pref `workspaceRatio` (not in `SYNCED_PREFS`).
* **Narrow:** a two-button segmented control `Source | Note` (SVG icons from the existing sprite,
  not emoji; visible text labels). The inactive pane is kept mounted.
* **Splitter:** WAI-ARIA *window splitter* pattern: `role="separator"`,
  `aria-orientation="vertical"`, `aria-valuenow/min/max`, `aria-controls` the source pane;
  `←/→` resize by 2 %, `Home/End` min/max; pointer capture for dragging; double-tap/Enter
  resets 55/45. 44 px minimum hit area (the visible line can be thinner).
* **Source re-layout (spikes, see §6):**
  * `pdf.js` re-zooms only on **`window` resize** (`pdf.js:311`). A splitter drag does not fire
    it. Replace with a `ResizeObserver` on the stage (debounced as today).
  * Foliate's paginator is laid out against its container. Hiding the source with `display:none`
    on narrow screens may leave it mis-measured when shown again. **Spike:** if it does not
    recover, hide with `visibility:hidden; position:absolute; inset:0; pointer-events:none`
    plus `inert` (keeps its box) instead of `display:none`/`hidden`.
* Inactive pane on narrow screens: `inert` (removes it from tab order and AT, preferable to
  `aria-hidden` alone) and `hidden` only if the spike allows.

### 4.4 Keyboard and focus

* Window key handlers must be scoped: the book viewer's `window` `keydown` (`book.js:63`) already
  ignores events whose target is inside `textarea, input` and the root's `keydown` does the
  same (`book.js:150`), so typing in the docked textarea does not turn pages. It **does** act on
  focus in buttons or the preview region, so those need the same pane check (focus inside
  `.pane-source` only).
* **Escape:** in the docked writer, Escape inside the textarea does nothing global; in the
  preview it returns to Edit (§3.6). Escape on the source pane triggers the viewer's
  `closeAll()` and therefore the dirty guard (§2.1). Verify this order explicitly.
* **No global pane-switch chord.** `Ctrl+Alt+←/→` conflicts with OS shortcuts. Panes are
  `role="region"` landmarks with `aria-label` ("Source: <title>", "Note: <title>"); the narrow-
  layout switch and a visible *Switch pane* button cover keyboard and touch. Revisit if the owner
  wants a chord, after a conflict test.
* Tapping *Note* on narrow screens must not auto-focus the textarea (the virtual keyboard would
  cover the page); focus the pane heading instead, and let the user tap into the text.

### 4.5 Quote bridge

**One shared builder** `quoteBlock({ text, sourceTitle, locator, anchor })` extracted from
`insights.insightBody` and used by `insightBody`, `compose.insertCitation` and the bridge, so
there is one citation grammar:

```markdown
> [!quote]+ [[Atomic Habits]] (Chapter 3, p. 42)
> The best ideas arrive when you revisit what you wrote.
>
> — [[Atomic Habits]], Chapter 3, p. 42
<!-- readover {"book":"gh:owner/repo|books/Atomic Habits.epub","at":"epubcfi(…)","format":"epub"} -->
```

* Includes the **anchor comment** so a quote in an essay can reopen the passage (the highlight
  extractor and reader already honour it, `markdown.js:69`) and passes `[[Book]]` the way
  existing insights do (`insights.js:225`). The `> —` source line is excluded from the garden's
  connection count (`garden.js` `inSourceLine`); the callout *header* link counts as a
  connection only if a note with that name exists (desirable for literature notes).
* Multi-line text (only possible from a **note pane** selection; viewers return one collapsed
  line) is prefixed per line, blank lines become a bare `>`.
* **Selection bar:** the book/PDF bars currently offer *Highlight* and *Add a note*
  (`book.js:304`, `pdf.js:383`). When `opts.dock.onQuote` is set, add a third button
  **Quote** that calls `onQuote({ text, chapter, page, at, title })` and clears the selection. It
  does **not** create an insight note (that is what *Highlight* does); *Highlight* remains
  available. Offer a combined "Highlight + quote" only if the owner wants it (§8).
* **Insertion:** `compose.insertAtCursor(text)` uses `applyEdit` (§2.5) at the textarea's current
  selection (browsers retain `selectionStart/End` across blur, so no separate "saved cursor" is
  needed), ensures blank lines around the block, updates dirty state, `autoResize`, schedules a
  preview re-render, and **does not call `focus()`** unless the writer pane is visible and the
  device has a hardware keyboard. Shows a toast with *Undo* (one `Ctrl+Z` also undoes it).
* **Reciprocal links:** for quotes from a **note** pane, add the source note to `citedInsights`
  so saving writes the existing reciprocal `## Related` link. Books are not notes, so no
  reciprocal write.

### 4.6 Same-note and concurrency guard

* The note reader showing note *N* while the docked writer edits *N* **disables Water, Graft,
  Rename/move, Prune/Replant, Delete and Edit** in that reader and shows *"Editing in the note
  pane"* (compare `currentKey()` to the reader's item key). This protects against whole-text
  overwrites from two code paths.
* Beyond UI disabling, the **real protection is §2.4**: baseline-sha conflict check, change
  banner, and never silently replacing textarea contents. The guard above is a convenience, not
  a safeguard.
* Background sync (`syncSource`, 15 min and on visibility) and cross-tab `note-updated` can
  change the open note at any time; both are covered by the §2.4 banner.

### 4.7 Entry points

* **Write beside** button in the book, PDF and note reader bars, shown only at ≥ 720 × 480 px (§8, decision 5). Presets: new note, title *"Notes on <title>"*, `sourceItem` for note readers, folder
  from `notesFolder()`.
* **Resume:** if a draft for `new` exists, the entry offers to continue it.
* **Dual reader (note ↔ note):** not built. Today a stacked reader gives a usable alternative
  (open the second note from a wikilink or the search sheet). Revisit if requested.

### 4.8 Accessibility and security

* WCAG 2.2 AA: target size (44 px), focus not obscured (sticky bars must not cover the focused
  caret, verify with the keyboard open), dragging alternative for the splitter (keyboard + presets),
  visible focus, reduced-motion respected for the pane transitions.
* All HTML still goes through `renderMarkdown` → DOMPurify (§3.6); the quote bridge inserts
  **Markdown text**, not HTML.
* The anchor comment contains a book ref and CFI only (no tokens).

---

## 5. Affected files

```
index.html               + formatting rail, Edit|Preview group, #writer-preview, dock slot class hooks
src/store.js             DB v3: `drafts` store; purgeSource; (diagnostics count)
src/ui/overlay.js        canClose guard (popstate / requestClose / closeAll)
src/ui/editor-helpers.js NEW  pure text transforms (+ applyEdit in a tiny DOM-aware sibling or here)
src/ui/compose.js        save lock, drafts, baseline check, preview, helpers wiring, openDocked/undock,
                         insertAtCursor/isDirty/currentKey, drawer variant when docked
src/ui/workspace.js      NEW (small)  splitter, narrow switcher, ratio pref  — only if it keeps viewers simple
src/viewers/book.js      opts.dock (+ Quote button), pane-scoped key handling, ResizeObserver
src/viewers/pdf.js       opts.dock (+ Quote button), ResizeObserver instead of window resize
src/ui/reader.js         opts.dock (Write beside), same-note guard; remove dead inline editor
src/insights.js          extract quoteBlock(); insightBody uses it
src/markdown.js          marked `checkbox` renderer (task boxes)
src/attachments.js       insertAtCursor → applyEdit
src/style.css            .is-docked, splitter, preview, rail, pane layouts
sw.js                    add new files to SHELL (test 9 enforces the list)
test-*.js, test-browser/ see §7
```

---

## 6. Milestones (re-sequenced)

| M | Deliverable | Depends on | Notes |
|---|---|---|---|
| **M0** | Phase 0: overlay `canClose`, save lock, drafts store (DB v3), baseline conflict check, undo-preserving `applyEdit` | — | Shippable alone; fixes real data-loss paths. Update diagnostics count and SW shell list |
| **M1** | `editor-helpers.js` + wiring, list continuation, `Alt+P` toggle, preview, task-box renderer | M0 | Delete the reader's dead inline editor here |
| **M2** | Formatting rail and chips, mobile-keyboard verification | M1 | |
| **M3** | `quoteBlock()` extraction; `compose.insertCitation` and `insightBody` use it | M0 | Refactor with golden tests, no UI change |
| **M4** | **Spikes:** (a) foliate layout after hide/show, (b) PDF `ResizeObserver`, (c) docked writer in a stub pane on desktop and mobile widths | M1 | Decision gate: confirm Option B or fall back to A/C |
| **M5** | `openDocked/undock`, splitter, narrow switcher, `opts.dock` in the three viewers, drawer variant | M4 | |
| **M6** | Quote button, `insertAtCursor` bridge, same-note guard, close guard in docked mode | M3, M5 | |

Versioning is left to the owner (v4.1 for M0–M2 and v4.2 for M3–M6 is a reasonable mapping).

---

## 7. Verification

### 7.1 `npm test` additions (Node, existing mock style)

* **Pure helpers:** table-driven tests for every §3.5 case (bullet/ordered/task/quote/empty/mid-item/code fence/indent), wrap/unwrap, heading cycle, link insert.
* **Overlay:** `canClose` refusal via `popstate` and `closeAll` (mock `history`).
* **Compose lifecycle:** double `handleDoneSave` → one write; draft save/clear/restore; baseline conflict prompt; preview toggle keeps textarea value/selection; preview Escape does not call `closeAll`.
* **Markdown:** task-list items render a `.task-box` with the right label; DOMPurify still strips `<input>`.
* **Quote builder:** golden output (single line, multi-line, with/without anchor, with/without locator); round-trip through `extractHighlights` returns the quote, attribution and `at`.
* **Linters/tests that already guard the change:** new files must be in `sw.js` `SHELL` (full-suite test 9), pass AST linkage (test 11) and `lint-no-undef`.
* Update diagnostics (IndexedDB store count).

### 7.2 Real-browser tier (new; not in default `npm test`)

The current mocks cannot check undo, IME, layout, touch, iframes or the virtual keyboard
(`spec.md` §13). Add a small **dev-only** smoke suite (Playwright is the usual choice; the repo
has an unused `jsdom` dev dependency that does not cover these either). Keep it out of the app's
runtime and out of `npm test` so the zero-build promise is intact. Minimum scenarios:

1. Type, `Ctrl+Z` after an inserted citation/link/image: undone.
2. Dirty writer, `history.back()`: still open.
3. Preview toggle keeps caret and scroll position; Escape in preview returns to edit.
4. Dock a PDF and an EPUB beside the writer at 1280 px; drag the splitter; both re-layout.
5. At 600 px: switch `Source | Note` repeatedly; EPUB position and writer caret preserved.
6. Quote from the EPUB selection lands as a well-formed block; `Ctrl+Z` removes it.
7. Mobile emulation: format chips do not dismiss the keyboard.

### 7.3 Manual matrix

iOS Safari (keyboard, IME, `popstate`), Android Chrome (Back button, IME), desktop Chrome /
Firefox / Safari (shortcut conflicts), installed ChromeOS PWA, with an IME (e.g. Japanese or
Chinese) for composition safety.

---

## 8. Decisions

**Resolved (owner, 2026-11-22)**

1. **Phase 0 ships first as a patch release** (data-loss fixes; M0).
2. **Writer-first flow is not required.** Docking (Option B) is the plan.
3. **After saving from the docked writer, the pane stays open** for continued writing. A first
   save of a new note converts the session to *editing that note* (the writer's
   `currentExistingItem` becomes the saved item, `baseSha` is refreshed, the dirty flag clears, the
   draft is deleted and a new one starts on the next edit). Save therefore means *commit and
   keep going*, not *commit and close*. See §2.3 for how this relates to autosave.
4. **Quote button is quote-only.** It inserts the selected source text into the draft; it does not
   create an insight note (insights stay available from seed cards in the feed and by selecting
   text in the reader).
5. **"Write beside" is gated by viewport, not by device class:** shown only when the window is at
   least 720 px wide and 480 px tall (tablets, landscape phones with room, desktop). Portrait
   phones keep the existing stacked flow (reader → writer) and the research drawer. Below 1024 px
   the segmented `Source | Note` layout applies; at ≥ 1024 px the split view applies. Re-evaluate
   on `resize`/orientation change without unmounting either pane.
6. **IndexedDB bump to v3 is accepted.**

**Still open**

7. A dev-only browser-test dependency (see the explanation delivered with this revision).
8. Delete the reader's unreachable inline editor (recommended in M1).
