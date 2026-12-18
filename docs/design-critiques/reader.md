# Impeccable Design Critique — Readover Reader / Book & PDF Viewers

- **Date**: 2026-12-18
- **Target**: `readover-staging` — Reader & Viewers (`src/ui/reader.js`, `src/ui/appearance.js`, `src/ui/highlight-note.js`, `src/viewers/book.js`, `src/viewers/pdf.js`, `src/style.css`)
- **Surface Mode**: **Read** (long-form reading & comprehension for Markdown notes, EPUBs, and PDFs) with **Operate** controls for highlighting, appearance, and note-taking
- **Method**: `dual-agent (A: 9257549b · B: 4561aee7)`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **3 / 4** | Progress & save toasts are clear, but `chrome-hidden` on boot hides `Opening…` (`F1`), and `status`/stepper values lack `aria-live="polite"` (`F16`). (`F1, F8 -> 4`) |
| 2 | Match Between System & Real World | **3 / 4** | Warm literary vocabulary; `[[ ]]` edit-bar button assumes wikilink literacy (`F10`). (`F10 -> 4`) |
| 3 | User Control & Freedom | **2 / 4** | `Escape` calls `closeAll()` and races with `Aa` popover (`F2`, P0, A+B); no way to edit/delete/list highlights in EPUB/PDF (`F5`). (`F2, F5 -> 3`) |
| 4 | Consistency & Standards | **2 / 4** | Dark/Night reader themes & `--surface` contrast failures (`F12`, `F13`, P0); 3 different `.selection-bar` implementations (`F4`, A+B); redundant `A−`/`A+` beside `Aa` (`F3`); `Aa` missing from Notes. (`F3, F4, F6 -> 3`) |
| 5 | Error Prevention | **3 / 4** | Strong cross-device `openedCfi` guard & local-first highlight safety; `discardBtn` discards edits with no confirmation (`F11`). (`F11 -> 4`) |
| 6 | Recognition Rather Than Recall | **2 / 4** | Booting into `chrome-hidden` hides Back and tap-zone affordances (`F1`); hidden `.reader-bar` stays keyboard-focusable (`F9`, A+B). (`F1, F9 -> 3`) |
| 7 | Flexibility & Efficiency of Use | **2 / 4** | PDF lacks TOC/outline and page-jump (`F7`); no keyboard shortcuts for chrome/TOC/Appearance (`F9`). (`F7, F9 -> 3`) |
| 8 | Aesthetic & Minimalist Design | **3 / 4** | Calm Paper/Sepia/Dark/Night palettes & Literata serif; `.reader-dock` has a `safe-area-inset-top` padding bug (`F6`, A+B) and redundant toolbar buttons (`F3`). (`F3, F6 -> 4`) |
| 9 | Error Recovery | **3 / 4** | Load failures reveal chrome and show `.reader-error`, but lack "Try again" / "Back to Shelf" buttons (`F8`). (`F8 -> 4`) |
| 10 | Help & Documentation | **2 / 4** | Reader-specific gestures (tap center for chrome, edge taps, hold Back) are undocumented in-surface (`F1`, `F9`). (`F1, F9 -> 3`) |
| **Total** | | **25 / 40** | **Fair — Genuinely authored reading sanctuary, undercut by P0 dark-mode contrast, Escape/focus traps, and viewer-parity gaps** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Authored, with uneven seams across the three readers.** Bundled Literata variable serif, 68ch measure, Paper/Sepia/Dark/Night palettes, mutually exclusive floating dock vs. selection bar, and citation cards with jump-to-source provenance feel genuinely crafted for contemplative reading. Cohesiveness breaks at the seams: EPUB/PDF boot into `chrome-hidden` with no onboarding cue, `A−`/`A+` duplicate `Aa`, Notes lack `Aa`, and EPUB/PDF highlights are one-way (no edit/delete/list).
- **Static & Detector Audit (B)**:
  - `impeccable detect --json index.html`: 7 warnings (`cramped-padding` on shared `.sheet` dialogs including `askNote` and TOC sheets, `low-contrast` `4.1:1`, `dark-glow`).
  - Static audit caught **18 defects** (4 P0, 6 P1, 6 P2, 2 P3). **Strong A+B agreement** on: `Escape` closing the entire reader instead of the `Aa` popover (`F2`), `.reader-dock` `safe-area-inset-top` padding bug (`F6`), inconsistent `.selection-bar` (`F4`), and Appearance Popover / `chrome-hidden` focus gaps (`F9`). **B-only P0 catches**: unreadable `.stepper-val`/`.seg-btn` (`~1.1:1`) in Dark/Night reader themes when app is in light mode (`F12`), undefined `--surface` causing white-on-white `.reader-dock` in dark mode (`F13`), and leaked `window` `pointerdown`/`keydown` listeners when `book.js`/`pdf.js` call `popover.remove()` directly (`F14`).

---

## Overall Impression

Readover's Reader is **the strongest aesthetic foundation in the app** (scoring 25/40—highest of all 6 surfaces). Fixing the **4 P0s** (dark/night popover contrast, `--surface` token, `Escape` layering, and `window` listener leak) and **unifying the three readers** (boot with chrome visible while loading, remove redundant `A−`/`A+`, share one `.selection-bar`, add highlight management & PDF page-jump) will make it feel like a dedicated e-reader.

## What's Working

1. **Mutually Exclusive Dock & Selection Bar** (`src/ui/reader.js:453-471`): Hiding `.reader-dock` when text is selected and snapshotting `currentSel` eliminates touch collisions cleanly.
2. **Unified Appearance System** (`src/ui/appearance.js`): Four calibrated themes (Paper, Sepia, Dark, Night) with matching PDF canvas filters, 68ch measure, hanging punctuation, and bundled Literata.
3. **Cross-Device Position Guard & Local-First Highlight Safety** (`src/viewers/book.js:345-374`): Waiting for actual movement (`openedCfi`) prevents clobbering synced progress, and local-first highlight saves protect insights offline.

---

## Priority Issues

### P0 — Critical

- **F2 — `Escape` Calls `closeAll()` and Races With the `Aa` Popover** *(A + B · H3, Keyboard)*  
  `src/ui/reader.js:534-545`, `src/viewers/book.js:151-162`, `src/viewers/pdf.js:147-158`, `src/ui/appearance.js:351-356`  
  Pressing `Escape` inside `book.js`/`pdf.js` stops propagation before `window` sees it, closing the entire reader stack instead of dismissing the `Aa` popover or popping one layer.  
  **Fix**: If `popover` is open, `Escape` calls `popover.dismiss()` and returns; otherwise `Escape` calls `close()` (popping one layer with unsaved-edit check), reserving `Shift+Escape` / hold-Back for `closeAll()`.

- **F12 — Dark & Night Reader Themes Render `.stepper-val` & `.seg-btn` Unreadable (`~1.1:1`) in Light App Mode** *(B · CSS/Contrast)*  
  `src/style.css:1994, 2030, 2087-2138`  
  `.reader[data-reader-theme='dark']` and `night` don't override `--ink`/`--muted`, leaving `#1d2320` text on `#191817`/`#0a0a0a`.  
  **Fix**: Override `--ink` and `--muted` on `.reader[data-reader-theme='dark']` and `night`.

- **F13 — Undefined `--surface` Token Causes White-on-White `.reader-dock` & Popover in Dark Mode** *(B · CSS/Tokens)*  
  `src/style.css:1233, 1876, 2002`  
  `--surface` is never defined in `:root`, falling back to `#fcfbf9`/`#ffffff` behind `#e3e7df` text in app dark mode (`~1.2:1`).  
  **Fix**: Define `--surface` in `:root` (light & dark) or replace with `var(--card)` / `var(--paper)`.

- **F14 — `window` Event Listeners Leak When Appearance Popover Is Closed Externally** *(B · Memory)*  
  `src/ui/appearance.js:358-368`, `src/viewers/book.js:74, 95, 218`, `src/viewers/pdf.js:49, 89, 334`  
  `book.js` and `pdf.js` call `popover.remove()` directly instead of `dismiss()`, leaking `pointerdown` and `keydown` listeners on `window` every time.  
  **Fix**: Expose `popover.dismiss = dismiss` and call `popover.dismiss()` everywhere.

### P1 — High

- **F1 — Books & PDFs Boot Into `chrome-hidden`, Hiding `Opening…` Status & Back Exit** *(A · H1, H6)* — `src/viewers/book.js:33, 45`, `src/viewers/pdf.js:25, 34`: Keep chrome visible while loading, auto-hide after first page renders, and show a one-time `"Tap center to show or hide controls"` toast.
- **F6 — `.reader-dock` Applies `env(safe-area-inset-top)` to a Bottom-Docked Pill** *(A + B · H8, Responsive)* — `src/style.css:1237-1239`: Remove `padding-top`/`padding-bottom` overrides; keep `padding: 6px 10px`.
- **F9 — `chrome-hidden` Leaves `.reader-bar` Keyboard-Focusable; Popover & Viewers Missing Focus Management** *(A + B · A11y)* — `src/style.css:1331-1335`, `src/ui/appearance.js:140`, `src/viewers/book.js:106`, `src/viewers/pdf.js:102`: Set `readerBar.inert = hidden`, focus active swatch on popover open + restore to `anchor` on dismiss, pass `opener` to `pushOverlay` in `book.js`/`pdf.js`.
- **F15 — Icon-Only `star` Button Missing `aria-label` & Duplicate DOM IDs in Stacked Note Readers** *(B · A11y)* — `src/ui/reader.js:189, 199-207`: Add `aria-label="Favourite"` and replace static `reader-dock-*` IDs with classes/`data-action`.

### P2 — Medium

- **F3 — Redundant `A−`/`A+` & `−`/`+` Buttons in `.reader-bar` Crowd Mobile & Desync From `Aa`** *(A)* — `src/viewers/book.js:36-42`, `src/viewers/pdf.js:27-31`.
- **F4 — Inconsistent `.selection-bar` Markup Across `reader.js`, `book.js`, & `pdf.js`** *(A + B)* — Extract shared `createSelectionBar()` with `role="toolbar"`, `aria-label`, and `.btn-cancel`.
- **F5 — No Way to Edit, Delete, or List Highlights Inside EPUB & PDF Viewers** *(A)* — `src/viewers/book.js:262-265`, `src/viewers/pdf.js:253-271`.
- **F7 — PDF Viewer Lacks Table of Contents (`doc.getOutline()`) & Page-Jump** *(A)* — `src/viewers/pdf.js:25, 31, 296`.
- **F8 — `.reader-error` Dead-Ends Without "Try Again" or "Back to Shelf" Buttons** *(A)* — `src/viewers/book.js:181`, `src/viewers/pdf.js:172`.
- **F16 — Missing `aria-live`, `aria-expanded` on `aaBtn`, `aria-labelledby` on `askNote`/TOC, `36px` Popover Touch Targets, Sepia `4.16:1` Contrast, & Undefined `--mark` Token** *(B)* — `src/ui/reader.js:195`, `src/ui/appearance.js:244, 316`, `src/style.css:1991, 2041, 2186`.

### P3 — Low

- **F10 — `[[ ]]` Edit-Bar Button Label & Duplicate `Graft` in Note Reader Overflow Menu** *(A)* — `src/ui/reader.js:191, 657`.
- **F11 — `discardBtn` Discards Inline Note Edits With No Confirmation; Native `confirm()` on Back** *(A + B)* — `src/ui/reader.js:530, 581-585`.
- **F17 — Inline `style="padding-left:..."` on TOC Items** *(B)* — `src/viewers/book.js:389`.

---

## Run Notes

- Ran full dual-agent critique (`Assessment A` + `Assessment B`) and `impeccable detect --json index.html` (`impeccable-engine 0.1.51`).
- `readover-staging` code was not modified (read-only critique).
