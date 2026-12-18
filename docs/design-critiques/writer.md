# Impeccable Design Critique — Readover Writer / Editor Deep-Dive

- **Date**: 2026-12-18
- **Target**: `readover-staging` — Writer & Editor (`#writer-canvas`, `#research-drawer`, `src/ui/compose.js`, `src/ui/highlight-note.js`, inline edit in `src/ui/reader.js`, `src/ui/overlay.js`, `src/style.css`)
- **Surface Mode**: **Operate** (high-stakes long-form authoring & synthesis where losing or overwriting user text is the worst failure)
- **Method**: `dual-agent (A: 4c1742ae · B: af8d9612)`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **2 / 4** | No dirty/unsaved indicator or draft status for existing notes (`F3`); `#writer-status` lacks `aria-live="polite"` (`F9`, A+B); no conflict banner on background sync (`F6`). (`F3, F6, F9 -> 3`) |
| 2 | Match Between System & Real World | **3 / 4** | Strong botanical metaphors, but status taxonomy drifts (`Seed/Budding/Evergreen` in Writer vs `Seed/Sprout/Sapling/Tree` + `status: done` in Settings, `F11`). (`F11 -> 4`) |
| 3 | User Control & Freedom | **1 / 4** | **Critical**: `popstate`/Back & `closeAll()` silently discard unsaved writing (`F1`); programmatic insertions wipe native `Ctrl+Z` undo (`F5`); cancelling edit from Reader hides `.reader-dock` (`F4`); closed `#research-drawer` traps focus & lacks Escape layering (`F13`, A+B). (`F1, F4, F5 -> 3`) |
| 4 | Consistency & Standards | **2 / 4** | Dark mode broken on `#writer-canvas` (`F14`, P0) & `.writer-done-btn` (`F15`); 3 inconsistent editing surfaces (`compose.js`, `askNote`, dead inline editor in `reader.js`); `safe-area-inset-top` bug on bottom bar (`F8`, A+B). (`F8, F11, F14 -> 3`) |
| 5 | Error Prevention | **1 / 4** | **Critical**: `Ctrl/⌘+Enter` is re-entrant (duplicate notes/commits, `F2`); zero draft autosave for existing notes (`F3`); no open-baseline `sha` conflict check (`F6`). (`F1, F2, F3, F6 -> 3`) |
| 6 | Recognition Rather Than Recall | **2 / 4** | Strong `[[` autocomplete & Research Drawer intent badges, but no Markdown preview/formatting rail, duplicate folder trigger (`F7`), and `[[` popup renders off-screen on long notes (`F12`, A+B). (`F7, F12 -> 3`) |
| 7 | Flexibility & Efficiency of Use | **2 / 4** | Has `Ctrl/⌘+Enter` and `[[` keys, but no `Ctrl+B/I/K`, no list continuation, no Escape on Research Drawer (`F13`), and no `Ctrl+Enter` in `askNote` or inline fallback. (`F10, F13 -> 3`) |
| 8 | Aesthetic & Minimalist Design | **3 / 4** | Calm 68ch editorial canvas; minor noise from 3 hidden legacy DOM buttons, duplicate folder display (`F7`), and no chevron on `#writer-crumbs`. (`F7, F11 -> 4`) |
| 9 | Error Recovery | **2 / 4** | Save errors preserve text, but `toast(err.message)` is raw and `imageInput` catch block only logs `console.error` with zero user feedback (`F9`). (`F9 -> 3`) |
| 10 | Help & Documentation | **2 / 4** | Helpful `#writer-body` placeholder, but `[[` autocomplete, `Ctrl+Enter`, and Research Drawer bridge scoring are undiscoverable in-surface. (`F10 -> 3`) |
| **Total** | | **20 / 40** | **Needs Work — Standout 68ch canvas & Research Drawer, undercut by P0 data-loss, re-entrancy, dark-mode, & Escape/focus bugs** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Intentionally authored for contemplative synthesis at the aesthetic layer, but fragile at the operational layer.** The 68ch Literata serif measure, warm paper tone, breadcrumb destination switcher, inline `[[` wikilink autocomplete, and intent-aware Research Drawer (1-hop peers + 2-hop bridges) are genuinely tailored to digital gardening. Under real long-form writing, however, asymmetric draft safety (zero autosave on existing notes), silent data loss on Back, broken `Ctrl+Z` undo after insertions, and a missing Markdown preview undermine trust.
- **Static & Detector Audit (B)**:
  - `impeccable detect --json index.html`: 7 warnings (`cramped-padding` applies to writer's `<dialog class="sheet">` metadata & `askNote` dialogs, `low-contrast` `4.1:1`, `dark-glow`).
  - Static audit caught **15 defects** (3 P0, 6 P1, 4 P2, 2 P3). **Strong A+B agreement** on: closed `#research-drawer` Escape/focus bug (`F13`), nested interactive elements in Research Drawer cards (`F10`), `safe-area-inset-top` on bottom `.writer-accessory-bar` (`F8`), sub-44px touch targets (`F8`), `#writer-status` missing `aria-live` (`F9`), and `[[` autocomplete popup rendering off-screen at the bottom of `.writer-measure` on long notes (`F12`). **B-only P0 catches**: undefined `--bg`/`--surface` breaking Dark Mode on `#writer-canvas` (`F14`), undefined `--accent`/`--mono` (`F14`), and closed `#research-drawer` remaining keyboard-focusable without `inert` (`F13`).

---

## Overall Impression

The Writer Canvas and Research Drawer are **Readover's most distinctive feature**, but they currently violate Readover's #1 rule (*"losing or overwriting their text is the worst failure"*). Fixing the **6 P0s** (Back/Escape dirty guard, `isSaving` lock, existing-note IndexedDB drafts, dark-mode tokens, and Research Drawer `inert` + Escape layering) plus **preserving native `Ctrl+Z` undo** and **restoring `.reader-dock` on cancel** will make the Writer truly production-grade.

## What's Working

1. **68ch Editorial Canvas & Tactile Restraint** (`src/style.css:1474-1529`): `max-width: 68ch`, Literata serif (`1.05rem / 1.7`), and borderless title/body create an immediate writing room.
2. **Intent-Aware Research Drawer** (`src/ui/compose.js:313-429`): Scoring candidate highlights by tag overlap (3×), 1-hop peers (4×), and 2-hop bridges (2×) with `.citation-intent-badge` turns citation picking into active synthesis.
3. **Inline `[[` Autocomplete With Path Disambiguation** (`src/ui/compose.js:660-778`): Fast matching across titles/paths/aliases with filename disambiguation only when needed.

---

## Priority Issues

### P0 — Critical

- **F1 — Browser/Android Back & `closeAll()` Silently Discard Unsaved Writing** *(A · H3, H5)*  
  `src/ui/overlay.js:5-9, 85-97`, `src/ui/compose.js:174-177, 1094-1106`  
  Only `#writer-back` checks `isDirty()`; `popstate` and `closeAll()` close unconditionally.  
  **Fix**: Add `canClose` guard to `pushOverlay()` so `popstate`, `requestClose`, and `closeAll` check `await top.canClose()`.

- **F2 — `Ctrl/⌘+Enter` Save Path Is Re-Entrant (Duplicate Notes / Double Commits)** *(A · H5)*  
  `src/ui/compose.js:828-843, 968-973`  
  `keydown` calls `handleDoneSave()` without checking an in-flight lock.  
  **Fix**: Add `let isSaving = false;` guard at top of `handleDoneSave()`, reset in `finally`.

- **F3 — Zero Draft Autosave or Recovery When Editing Existing Notes** *(A · H1, H5)*  
  `src/ui/compose.js:181-204`  
  `triggerAutoSave()` returns early for `currentExistingItem || activeSourceItem`.  
  **Fix**: Store debounced drafts in IndexedDB `drafts` (keyed by `sourceId|path` and `'new'`), flushing on `visibilitychange` / `pagehide`, and prompt to restore on reopen.

- **F13 — Closed `#research-drawer` Remains Keyboard-Focusable & Missing Escape Layering** *(A + B · Keyboard)*  
  `index.html:846`, `src/style.css:1588-1609`, `src/ui/compose.js:597-620`, `src/ui/overlay.js`  
  Hidden only via `transform: translateY(100%)` (no `inert`), so Tabbing past `.writer-accessory-bar` enters off-screen controls; `Escape` does not layer `autocomplete → Research Drawer → Metadata sheet → Writer canvas`.  
  **Fix**: Set `drawer.inert = true` when closed; add canvas-level Escape layering.

- **F14 — Undefined `--bg`, `--surface`, `--accent`, & `--mono` Break Dark Mode & Badges** *(B · CSS/Contrast)*  
  `src/style.css:1354, 1388, 1543, 3887-3889, 3979`  
  `.writer-canvas`, `.writer-header`, and `.writer-accessory-bar` fall back to light cream in dark mode (~1.2:1 contrast); `.citation-intent-badge` and `.wiki-autocomplete-path` lose styling.  
  **Fix**: Replace `--bg`→`var(--paper)`, `--surface`→`var(--card)`, `--accent`→`var(--action)`, define `--mono` in `:root`.

### P1 — High

- **F4 — Cancelling an Edit From Note Reader Permanently Hides `.reader-dock`** *(A · H3)* — `src/ui/reader.js:587-607`: Restore `showDock()` in an `onClose` callback whenever `opts.editNote` closes without saving.
- **F5 — Programmatic Text Insertions Wipe Browser Native `Ctrl+Z` Undo Stack** *(A · H3)* — `src/ui/compose.js:586, 630, 637, 774`: Route insertions through `applyEdit()` using `document.execCommand('insertText', false, text)` with `setRangeText` fallback.
- **F6 — No Open-Baseline `sha` Conflict Detection on Existing Notes** *(A · H1, H5)* — `src/ui/compose.js:846-879`: Capture `openBaseSha` on open, warn on `readover:notes-changed`, and compare `sha` before writing.
- **F8 — `safe-area-inset-top` Bug on Bottom `.writer-accessory-bar` & Sub-44px Touch Targets** *(A + B · Responsive)* — `src/style.css:1404, 1451, 1540-1542, 1565, 3925`: Fix `padding-top: 8px` and set `min-height: 44px` on `.writer-done-btn`, `.writer-bar-btn`, `.writer-crumbs`, `.insight-picker-insert`.
- **F15 — `.writer-done-btn` Fails WCAG AA Contrast (`4.0:1` Light, `2.2:1` Dark)** *(B · Contrast)* — `src/style.css:1443-1445`: Use `background: var(--action); color: var(--action-ink);`.
- **F16 — Unlabelled Inputs (`#writer-title`, `#writer-body`, `newFolderInput`), Missing `[[` Combobox ARIA (`aria-activedescendant`), Missing `aria-expanded` on Cite & `aria-live` on `#writer-status`, Nested Interactive Elements in Research Drawer** *(A + B · A11y)* — `index.html:810-824`, `src/ui/compose.js:224, 542-568, 733-768`.

### P2 — Medium

- **F7 — Duplicate Folder Trigger (`#writer-crumbs` & `#writer-btn-meta`) & Hidden Tags/Status** *(A)* — `index.html:804-808, 837-839`.
- **F9 — Silent Failure on Image Attachment (`console.error` Only)** *(A)* — `src/ui/compose.js:649-658`.
- **F11 — Status Taxonomy Mismatch (`Seed/Budding/Evergreen` vs `Seed/Sprout/Sapling/Tree`) & Dead Inline Editor in `reader.js`** *(A)* — `src/ui/compose.js:264-271`, `src/ui/reader.js:608-652`.
- **F12 — `[[` Autocomplete Popup Positioned at Bottom of `.writer-measure` (Off-Screen on Long Notes), `autoResize()` Layout Thrash, & `.writer-crumbs` Clipping** *(A + B)* — `src/style.css:1394-1429, 3929-3945`, `src/ui/compose.js:123-128, 736`.
- **F17 — `outline: none` Without `:focus-visible` on Writer Inputs & Inline Styles in `compose.js`/`index.html`** *(B)* — `src/style.css:1492, 1513, 1640, 1722`, `index.html:840-842`.

### P3 — Low

- **F18 — `askNote` Dialog Missing `aria-labelledby` & Inline Edit Fallback Missing `Ctrl/Cmd+Enter`** *(B)* — `src/ui/highlight-note.js:12-18`, `src/ui/reader.js:611-625`.

---

## Run Notes

- Ran full dual-agent critique (`Assessment A` + `Assessment B`) and `impeccable detect --json index.html` (`impeccable-engine 0.1.51`).
- `readover-staging` code was not modified (read-only critique).
