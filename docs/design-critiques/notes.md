# Impeccable Design Critique — Readover Notes Surface

- **Date**: 2026-12-17
- **Target**: `readover-staging` — Notes & Writer surface (`index.html`, `src/style.css`, `src/ui/notes.js`, `src/ui/compose.js`, `src/app.js`)
- **Surface Mode**: **Operate** (personal reading & note-taking PWA where losing/overwriting user text is the worst failure)
- **Method**: `dual-agent (A: a5557f02 · B: f749f5d7) + Playwright Chromium 159.0.8154.6`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **3 / 4** | New-note autosave & search coverage banner are strong; editing existing notes has no dirty indicator (`F6`) and no `aria-live` on `#writer-status`/search (`F17`). (`F1, F6 -> 4`) |
| 2 | Match Between System & Real World | **3 / 4** | Botanical metaphors fit well, but `Observatory`/`Actions ▾` sit next to file-manager breadcrumbs and `Done` understates a cloud-syncing Save (`F8`, `F11`). (`F8, F11 -> 4`) |
| 3 | User Control & Freedom | **2 / 4** | `Escape`/Back silently discards unsaved edits on existing notes (`F1`); discarding a new note leaves a zombie draft (`F2`); empty states lack Clear/Reset (`F9`). (`F1, F2, F9 -> 3`) |
| 4 | Consistency & Standards | **2 / 4** | Topbar keeps Feed's `#scope-btn`/`#search-btn` visible on Notes (`F3`); nested interactive elements (`F7`, A+B); dark-mode broken in Writer (`F13`, `F14`, P0); native `confirm()` (`F8`). (`F3, F4, F7 -> 3`) |
| 5 | Error Prevention | **1 / 4** | **Critical Operate-mode gap**: editing existing notes disables autosave AND `Escape`/Back bypasses `isDirty()` (`F1`). (`F1, F2 -> 3`) |
| 6 | Recognition Rather Than Recall | **3 / 4** | Breadcrumbs, growth badges, and `[[` autocomplete help, but dual Filter/Search controls confuse scope (`F3`) and focus outlines are suppressed (`F10`). (`F3, F10 -> 4`) |
| 7 | Flexibility & Efficiency of Use | **3 / 4** | Strong accelerators (`Ctrl+Enter`, `/`, `[[`, multi-select Move/Export); missing bulk Prune/Archive (`F12`). (`F12 -> 4`) |
| 8 | Aesthetic & Minimalist Design | **2 / 4** | Writer canvas is calm, but Notes index stacks 3 toolbars (10 controls) above the first note (`F3`, `F4`), and `.writer-accessory-bar` has an iOS `safe-area-inset-top` bug (`F5`, A+B). (`F3, F4, F5 -> 3`) |
| 9 | Error Recovery | **2 / 4** | Save failures preserve text, but `toast(err.message)` surfaces raw exceptions with no retry/local-fallback guidance (`F6`). (`F1, F6 -> 3`) |
| 10 | Help & Documentation | **3 / 4** | Good Settings → Garden guides and placeholder hints; lacks contextual help on Notes index (`F11`). (`F11 -> 4`) |
| **Total** | | **24 / 40** | **Fair — Standout Authoring Canvas & Research Drawer, undercut by P0 data-loss & dark-mode contrast bugs** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Authored core, diluted by utility-chrome drift.** `#writer-canvas` (`68ch` Literata serif, warm paper, contextual 1-hop/2-hop Research Drawer citations, inline `[[` wikilink autocomplete) feels genuinely authored for synthesis. The `#notes` index drifts into generic file-manager chrome with 3 stacked toolbars (10 controls) above the first note, and the Operate safety contract breaks on existing-note edits (`F1`).
- **Static & Detector Audit (B)**:
  - `impeccable detect --json index.html`: **7 warnings** — `cramped-padding` on `#observatory-sheet` (`index.html:704`, launched directly from Notes) and 4 other `<dialog class="sheet">` elements, `low-contrast` (`4.1:1` green pill at `index.html:174`), and `dark-glow` (`#3f8f5a`).
  - Static audit caught **16 defects** (2 P0, 5 P1, 6 P2, 3 P3). **Strong A+B agreement** on: nested interactive elements (`F7`), `.writer-accessory-bar` `padding-top: env(safe-area-inset-top)` bug (`F5`), and suppressed focus outlines (`F10`). **B-only catches**: P0 dark-mode failure on `#writer-canvas` (`--bg`/`--surface` undefined, `F13`), P0 WCAG AA failure on `.writer-done-btn` in both themes (`F14`), hidden `<main>` landmark (`F15`), unlabelled Writer/Metadata inputs (`F16`), undefined `--accent`/`--border`/`--mono` breaking multi-select highlight & `.citation-intent-badge`, missing `aria-live` (`F17`), and `[[` autocomplete missing `aria-activedescendant`.
- **Live Playwright Verification (`1280×800` & `390×844`, Light & Dark)**: `0` console/page errors, `0` horizontal overflow. Confirmed `mainVisible: false` (`F15`), `h1Count: 0` (`F18`), and Notes header buttons (`Filter`, `Observatory`, `Actions ▾`) at `38px` tall / empty-state buttons at `40px` tall.

---

## Overall Impression

Readover's **Writer Canvas and Research Drawer are the crown jewel of the app**—calm, editorial, and genuinely intelligent. Fixing the **three P0s** (existing-note data loss on Back/Escape, dark-mode Writer canvas contrast, and `.writer-done-btn` contrast) plus **decluttering the Notes index topbar** will make Notes feel as trustworthy as it is thoughtful.

## What's Working

1. **Tactile Authoring Canvas** (`src/style.css:1348-1529`): `68ch` measure, `Literata` serif at `1.05rem / 1.7`, and borderless inputs create immediate writing calm.
2. **Intent-Aware Research Drawer** (`src/ui/compose.js:313-572`): Scoring highlights by tag overlap + 1-hop peers + 2-hop bridge notes and explaining *why* each matched (`Direct peer`, `Bridge via [[...]]`) is standout product character.
3. **Honest Search Coverage Banner** (`src/ui/notes.js:369-385`): Proactively explaining when uncached notes are title-only searchable builds trust.

---

## Priority Issues

### P0 — Critical

- **F1 — Silent Data Loss on `Escape` / Back When Editing Existing Notes or Highlight Notes** *(A · H3, H5)*  
  `src/ui/compose.js:174-183, 1094-1106`, `src/ui/overlay.js:5-27`  
  `triggerAutoSave()` returns early for existing/highlight notes, and `pushOverlay()` closes `#writer-canvas` unconditionally on `Escape`/`popstate`, bypassing `isDirty()`.  
  **Fix**: Persist per-note edit drafts in `localStorage` keyed by `readover.draft.${item.key}`; route `Escape`/`popstate` through the dirty-check guard (or keep draft & toast `"Unsaved draft kept"`).

- **F13 — Undefined `--bg` and `--surface` Tokens Break `#writer-canvas` in Dark Mode** *(B · CSS/Contrast)*  
  `src/style.css:1354, 1388, 1543`  
  `.writer-canvas`, `.writer-header`, and `.writer-accessory-bar` fall back to `#fbf9f5`/`#fcfbf9` in dark mode while `--ink` is `#e3e7df` (~1.2:1 contrast).  
  **Fix**: Replace `var(--bg, #fbf9f5)` and `var(--surface, #fcfbf9)` with `var(--paper)` / `var(--card)`.

- **F14 — `.writer-done-btn` Fails WCAG AA Contrast in Both Light & Dark Themes** *(B · CSS/Contrast)*  
  `src/style.css:1443-1445`  
  `#ffffff` on `--healthy` is ~4.0:1 in light mode and ~2.2:1 in dark mode.  
  **Fix**: Use `background: var(--action); color: var(--action-ink);` (≥7:1 in both themes) and drop `!important`.

### P1 — High

- **F2 — Discarding a New Note Leaves a Zombie Draft in `localStorage`** *(A · H3, H5)*  
  `src/ui/compose.js:174-177, 1057-1069`  
  Confirming discard does not remove `readover.draft`, so the discarded text reappears next time `+` is tapped.  
  **Fix**: Clear `readover.draft` and cancel `autoSaveTimer` on confirmed discard.

- **F3 — Topbar Feed Controls (`#scope-btn`, `#search-btn`) Collide with Notes' Own Filter & Search** *(A · H4, H6, H8)*  
  `index.html:83-89`, `src/ui/notes.js:47, 256-268`  
  Notes shows 3 stacked control bars (10 simultaneous controls) including Feed-scoped `#scope-btn` and modal `#search-btn` right above Notes' own search & filter.  
  **Fix**: Hide `#scope-btn` and `#search-btn` when `#notes` is active and route `/` to `notes.focusSearch()`.

- **F5 — iOS `safe-area-inset-top` Bug on Bottom `.writer-accessory-bar`** *(A + B · H8, Responsive)*  
  `src/style.css:1540-1542`  
  Sets `padding-top: env(safe-area-inset-top, 0px)` on a bottom toolbar (0px top padding on non-notched devices, 47–59px empty gap on notched iPhones).  
  **Fix**: Use `padding-top: 8px; padding-bottom: max(8px, env(safe-area-inset-bottom, 8px));`.

- **F7 — Invalid Nested Interactive Elements in Multi-Select Rows & Research Drawer Cards** *(A + B · H4, A11y)*  
  `src/ui/notes.js:322-336`, `src/ui/compose.js:542-568`  
  `<input type="checkbox">` nested inside `<button class="note-row selecting">`; `<button class="insight-picker-insert">` nested inside `<div role="button" tabindex="0">` (which also ignores `Space`).  
  **Fix**: Use `<label class="note-row selecting">` wrapping the checkbox; remove `role="button" tabindex="0"` from `.insight-picker-card` so the `Insert citation` button is the sole interactive control.

- **F15 — `<main>` Landmark Hidden When Notes Is Active** *(B + Playwright · A11y)*  
  `index.html:100-102`, `src/app.js:1589-1594` — Wrap `#feed`, `#shelf`, and `#notes` in one persistent `<main>`.

- **F16 — Unlabelled Form Inputs in `#writer-canvas` & Undefined `--accent`/`--border`/`--mono` Tokens** *(B · A11y, CSS)*  
  `index.html:817-818`, `src/ui/compose.js:224-231`, `src/style.css:3352, 3369, 3376, 3887-3889, 3979`  
  Add `aria-label` to `#writer-title`, `#writer-body`, and `newFolderInput`; replace `--accent` with `var(--action)`, `--border` with `var(--line)`, and define `--mono` in `:root`.

### P2 — Medium

- **F4 — Duplicate `Observatory` & `Folder/Meta` Controls** *(A · H4, H8)* — `src/ui/notes.js:50-65, 151`, `index.html:804-808, 837-839`.
- **F6 — Missing Unsaved-State Indicator & Raw Save Error Messages** *(A · H1, H9)* — `src/ui/compose.js:843, 957-959`.
- **F8 — Native `window.confirm()` on Writer Discard** *(A · H2, H4)* — `src/ui/compose.js:175`: Replace with themed `sheet()`.
- **F9 — Empty Search & Filter States Lack One-Tap Clear/Reset Buttons** *(A · H3, H9)* — `src/ui/notes.js:445, 566`.
- **F10 — Suppressed Focus Outlines (`outline: none`) on `#writer-title`, `#writer-body`, `.research-drawer-input`** *(A + B · A11y)* — `src/style.css:1492, 1513, 1640-1645`.
- **F17 — Missing `aria-live` on `#writer-status`, `bulkCount`, & Search Results; `[[` Autocomplete Missing `aria-activedescendant`** *(B · A11y)* — `index.html:810`, `src/ui/notes.js:71, 436-446`, `src/ui/compose.js:733-768`.
- **F18 — Missing `<h1>`, Sub-44px Touch Targets (`.writer-done-btn` 36px, `.crumb-btn` ~26px, Notes bar 38px), & `.notes-bar`/`.folder-name` 390px Overflow** *(B + Playwright)* — `src/style.css:1451, 3147-3153, 3195, 3247-3257`.

### P3 — Low

- **F11 — `Done` Button Label Understates Cloud Save** *(A · H2)* — `index.html:811`: Rename to `Save` (`title="Save note (Ctrl+Enter)"`).
- **F12 — No Bulk Prune/Archive in Multi-Select Mode** *(A · H7)* — `src/ui/notes.js:68-75`.
- **F19 — Inline Styles in `compose.js`, Duplicate `.notes-bar-actions`, Missing `type="button"` in `notes.js`** *(B)* — `src/ui/compose.js:531, 538`, `src/style.css:3281, 3784`, `src/ui/notes.js:349`.

---

## Cognitive Load, Emotional Journey, & Persona Red Flags

- **Cognitive Load (4/8 failures — High on Notes Index; Low on Writer Canvas)**: 10 simultaneous controls above the first note (`.topbar` + `.notes-top` + `.notes-bar`), with Feed-scoped `#scope-btn` colliding with Notes `Filter`.
- **Emotional Journey**: High peak in `#writer-canvas` + Research Drawer; sharp valleys on `#notes` chrome clutter (`F3`) and silent edit loss on `Escape`/Back (`F1`).
- **Key Persona Red Flags**:
  - *Power User (Alex)*: `/` opens modal search instead of `.notes-search`; no bulk Prune; accidental `Escape` wipes edits (`F1`).
  - *Accessibility-Dependent (Sam)*: Nested interactive elements (`F7`), suppressed focus outlines (`F10`), unlabelled Writer inputs (`F16`), no `<main>` (`F15`).
  - *Distracted Mobile User (Casey)*: iOS `safe-area-inset-top` bug on bottom bar (`F5`), back-swipe wipes edits (`F1`), native `confirm()` (`F8`).
  - *Long-Form Gardener (Maya)*: Zero autosave on existing notes (`F1`); Feed `#scope-btn` ("Everything") confuses Notes filter state (`F3`).

---

## Run Notes

- Ran full dual-agent critique (`Assessment A` + `Assessment B`), `impeccable detect --json index.html` (`impeccable-engine 0.1.51`), and Playwright Chromium `159.0.8154.6` across `1280×800` and `390×844` in light & dark modes.
- `readover-staging` code was not modified (read-only critique).
