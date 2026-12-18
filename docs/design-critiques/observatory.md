# Impeccable Design Critique — Readover Knowledge Observatory

- **Date**: 2026-12-18
- **Target**: `readover-staging` — Observatory surface (`#observatory-sheet`, `src/ui/observatory.js`, `src/observatory.js`, `index.html`, `src/style.css`)
- **Surface Mode**: **Operate** (garden health, graph topology, literature harvest, and library triage)
- **Method**: `dual-agent (A: d83ee5c6 · B: 4c0e9e75) + Playwright Chromium 159.0.8154.6`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **2 / 4** | Silent truncation (`Orphan Detection (47)` showing 8, `F7`), no in-sheet Refresh (`F3`), scroll position not reset on tab switch (`F6`). (`F3, F6, F7 -> 3`) |
| 2 | Match Between System & Real World | **2 / 4** | Academic/graph-theory jargon (*Network Density*, *Downstream Citation Yield*, *Provenance Ranking*) clashes with Readover's botanical voice (`F5`, `F9`). (`F5, F9 -> 3`) |
| 3 | User Control & Freedom | **2 / 4** | Grafting an orphan forcibly closes Observatory and opens the note (breaks batch triage); no in-sheet Refresh (`F3`). (`F3 -> 3`) |
| 4 | Consistency & Standards | **2 / 4** | Clickable `<div>` rows (`F1`, A+B); incomplete WAI-ARIA Tabs + `aria-live` on whole body (`F2`, A+B); `.bridged-folder` `3.4:1` contrast (`F12`); 40px tabs (`F8`); missing `.status-resting` (`F11`). (`F1, F2, F8 -> 3`) |
| 5 | Error Prevention | **3 / 4** | Mostly read-only; Graft checks `canWrite(src)` and uses `pickNote`. Minor gap: no inline undo after grafting (`F3`). (`F3 -> 4`) |
| 6 | Recognition Rather Than Recall | **2 / 4** | Diagnosis & maturity cards are read-only dead ends (`F4`); hidden mobile tab overflow (`708px` in `390px`, Playwright-confirmed, `F8`); opaque formulas (`F5`). (`F4, F5, F7, F8 -> 3`) |
| 7 | Flexibility & Efficiency of Use | **1 / 4** | No Arrow-key tab navigation (`F2`), no keyboard access to open orphans (`F1`), no batch grafting (`F3`). (`F1, F2, F3 -> 3`) |
| 8 | Aesthetic & Minimalist Design | **3 / 4** | Clean card rhythm & `.tabular` numerals; held back by redundant `Open`/`Read Book` buttons (`F10`), duplicated `Links / Note` (`F9`), and dense mobile rows (`F8`). (`F8, F9, F10 -> 4`) |
| 9 | Error Recovery | **3 / 4** | Clear error + `Retry` button; error state omits `id="observatory-title"` breaking `aria-labelledby` (`F2`, A+B). (`F2 -> 4`) |
| 10 | Help & Documentation | **1 / 4** | Technical metrics (*Network Density*, *Citation Yield*, *Tag Co-occurrence*) lack plain-language definitions or guidance (`F5`). (`F5 -> 3`) |
| **Total** | | **21 / 40** | **Needs Work — Strong botanical primitives & inline grafting, undercut by keyboard/ARIA gaps and passive telemetry** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Half-authored — botanical in metaphor, generic SaaS dashboard in structure and voice.** Reuses Readover's growth glyphs, semantic tokens, serif headings, and inline orphan grafting, but swings abruptly into cold bibliometrics (*Network Density*, *Downstream Citation Yield*, *Provenance Ranking*) and leaves Macro Garden & Domain Landscape mostly read-only.
- **Static & Detector Audit (B)**:
  - `impeccable detect --json index.html`: **1 warning on `#observatory-sheet`** — `cramped-padding` at `index.html:704` (`.observatory-inner { padding: 0; }`).
  - Static audit caught **11 defects** (0 P0, 3 P1, 6 P2, 2 P3). **Strong A+B agreement** on: clickable `<div>` rows (`F1`), incomplete WAI-ARIA Tabs + `aria-live="polite"` on whole body + missing `id="observatory-title"` in error state (`F2`), unrevoked `URL.createObjectURL` (`F6`), `40px` `.observatory-tab` & mobile row/overflow issues (`F8`), and missing `.status-resting` CSS (`F11`). **B-only catches**: `.bridged-folder` `3.4:1` light-mode contrast failure (`F12`), non-semantic `<b>` heading in Macro Garden, decorative bars/`↔` missing `aria-hidden="true"`, inline `style="width:...%"` attributes, and double `padding-bottom`.
- **Live Playwright Verification (`1280×800` & `390×844`, Light & Dark)**: `0` console/page errors, `0` dialog horizontal overflow, Close button `44×44px` (passes). Confirmed all 4 `.observatory-tab` buttons measure `40px` tall (`F8`) and total `708px` wide inside `390px` mobile (`F8`).

---

## Overall Impression

Observatory has **two standout ideas**—inline Orphan Grafting and Cross-Domain Conceptual Bridges—and crisp typographic/tabular discipline. Fixing the **P1 keyboard/ARIA gaps** (`F1`, `F2`), letting **Graft stay in-sheet for batch tending** (`F3`), making **Macro Garden actionable** (`F4`), and **translating the bibliometric jargon into Readover's botanical voice** (`F5`) will turn Observatory from a passive report into a genuine gardening workbench.

## What's Working

1. **Inline Grafting on Orphans** (`src/ui/observatory.js:307-355`): Directly turns a diagnostic metric into an immediate gardening act (including reciprocal links).
2. **Cross-Domain Conceptual Bridges** (`src/observatory.js:248-279`, `src/ui/observatory.js:387-447`): Surfacing notes that connect multiple top-level folders with `ownFolder ↔ bridgedFolders` pills is uniquely tailored to Readover.
3. **Typography & Tabular Discipline** (`src/style.css:5343, 5556, 6053`): Pairing `--serif` titles with `.tabular` numerals gives the metrics real editorial polish.

---

## Priority Issues

### P1 — High

- **F1 — Clickable `<div>` Rows Block Keyboard & Screen-Reader Users From Opening Notes/Books** *(A + B · H4, H7, A11y)*  
  `src/ui/observatory.js:294-305` (Orphans), `388-405` (Bridges), `529-532` (Harvest)  
  `.row-main.clickable` and `.book-card-main.clickable` are `<div>` elements with `onclick` and no `tabindex`/`role`/keyboard handler. In Orphan Detection there is no separate Open button, so keyboard users cannot open orphaned notes at all.  
  **Fix**: Replace clickable `<div>` containers (or title triggers) with native `<button type="button">` elements.

- **F2 — Incomplete WAI-ARIA Tabs Pattern, Aggressive `aria-live`, & Broken Error-State `aria-labelledby`** *(A + B · H4, H7, H9, A11y)*  
  `src/ui/observatory.js:88-93, 102, 141-170`  
  1. `<nav role="tablist">` lacks `id`/`aria-controls`, roving `tabindex`, and `ArrowLeft`/`ArrowRight`/`Home`/`End` navigation.
  2. `bodyContainer` uses `role="region" aria-live="polite"` instead of `role="tabpanel"` with `aria-labelledby`, dumping the entire tab into screen readers on every switch.
  3. Error-state `<h2>` omits `id="observatory-title"`, breaking `<dialog aria-labelledby="observatory-title">`.  
  **Fix**: Implement full WAI-ARIA Tabs (`<div role="tablist">`, `role="tabpanel"`, roving `tabindex`, Arrow/Home/End keys), remove `aria-live="polite"` from `bodyContainer`, and add `id="observatory-title"` to the error `<h2>`.

### P2 — Medium

- **F3 — No In-Sheet Refresh & Grafting Forcibly Closes Observatory (Breaks Batch Triage)** *(A · H1, H3, H7)* — `src/ui/observatory.js:114-132, 345-347`: Wire the unused `refresh` callback to a header button; after grafting, stay in Observatory, call `refresh()` preserving `activeTab`, and toast with an optional `"Open note"` action.
- **F4 — Macro Garden Diagnosis & Maturity Cards Are Read-Only Dead Ends** *(A · H1, H6)* — `src/ui/observatory.js:204-261`: Add a `"Tend N thirsty notes"` CTA inside `.observatory-diagnosis-card` and make maturity cards clickable/expandable.
- **F5 — Academic/Graph-Theory Jargon Clashes With Readover's Botanical Voice** *(A · H2, H6, H10)* — `index.html:712`, `src/ui/observatory.js:38, 129, 286-289, 440, 506, 677`: Replace *Network Density*, *Downstream Citation Yield*, *Provenance Ranking*, and *Tag Co-occurrence* with plain botanical language + 1-line explanations.
- **F6 — Unrevoked `URL.createObjectURL(b.blob)` Memory Leak & Unreset Scroll Position on Tab Switch** *(A + B · Performance, H1)* — `src/ui/observatory.js:172-184, 512`: Revoke created URLs on tab switch and dialog close; reset `bodyContainer.scrollTop = 0` on tab switch.
- **F7 — Silent Truncation (`Orphan Detection (47)` Showing 8) & 30 Flat Tag Chips** *(A · H1, H6, H8)* — `src/ui/observatory.js:293, 387, 619`: Add `"Showing 8 of 47"` + `"Show all"` progressive disclosure.
- **F8 — Mobile Touch Targets (`40px` Tabs), Clipped `708px` Tab Bar on `390px`, & Unstacked Mobile List Rows** *(A + B + Playwright · Responsive)* — `src/style.css:5403-5408, 5695-5704, 5752-5756, 6035-6039, 6080-6114`: Bump `.observatory-tab` to `min-height: 44px`, add scroll fade mask (or shorter tab labels), add `min-width: 0; flex: 1;` to `.bridge-info`, `flex-wrap: wrap` to `.cluster-tags`, and stack `.observatory-list-row` at `≤600px`.
- **F9 — Conditional `Sources` vs `Total Grafts` Ribbon Stat & Duplicated `Links / Note`** *(A · H2, H4, H8)* — `src/ui/observatory.js:269-270, 286`: Always show `Total Grafts` in Macro Garden.
- **F12 — `.bridged-folder` Badge Fails WCAG AA Contrast in Light Mode (`~3.4:1`)** *(B · Contrast)* — `src/style.css:5770-5776`: Add a darker `--healthy-ink` token (`#1e6138`, >6:1) for light mode.
- **F13 — Non-Semantic `<b>` Heading, Missing `aria-hidden="true"` on Bars/`↔`, & Inline `style="width:...%"`** *(B · A11y, CSP)* — `src/ui/observatory.js:212, 216-223, 256, 396, 601, 664`.

### P3 — Low

- **F10 — Inconsistent Interactivity in Domain Landscape & Redundant `Open`/`Read Book` Buttons** *(A)* — `src/ui/observatory.js:401-428, 531, 596-684`.
- **F11 — Missing `.status-resting` CSS Rule (Empty Garden Gets Green Healthy Border), Double `padding-bottom`, & Dead Selectors** *(A + B)* — `src/observatory.js:207`, `src/style.css:5318, 5451, 5506`.

---

## Run Notes

- Ran full dual-agent critique (`Assessment A` + `Assessment B`), `impeccable detect --json index.html` (`impeccable-engine 0.1.51`), and Playwright Chromium `159.0.8154.6` across `1280×800` and `390×844` in light & dark modes.
- `readover-staging` code was not modified (read-only critique).
