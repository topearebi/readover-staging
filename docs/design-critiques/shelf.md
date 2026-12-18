# Impeccable Design Critique — Readover Shelf Surface

- **Date**: 2026-12-17
- **Target**: `readover-staging` — Shelf surface (`index.html`, `src/style.css`, `src/ui/shelf.js`, `src/covers.js`, `src/ui/sheet.js`, `src/app.js`)
- **Surface Mode**: **Operate** (personal reading & note-taking PWA where losing/overwriting user text is the worst failure)
- **Method**: `dual-agent (A: 194538e0 · B: 92fc30d6)`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **2 / 4** | Multi-file upload toasts overwrite each other with no failure summary; no loading state on remote book open (`F5`). (`F5 -> 3`) |
| 2 | Match Between System & Real World | **2 / 4** | Engineering jargon ("Ingest an EPUB or PDF", "Cache State", "Bulk storage migration…") and unexplained `Observatory` button (`F8`). (`F8 -> 3`) |
| 3 | User Control & Freedom | **2 / 4** | Permanent book delete uses native `confirm()` with no Undo (despite `DESIGN_NOTES.md` §6 specifying 10s Undo) (`F1`). (`F1 -> 3`) |
| 4 | Consistency & Standards | **2 / 4** | Dark mode broken in Storage Breakdown (`F2`, P0) and Book Details badges; native `confirm()` clashes with `sheet()` (`F1`); no `<main>` landmark (`F11`). (`F2, F1 -> 3`) |
| 5 | Error Prevention | **2 / 4** | Delete gives no reassurance that linked notes/highlights survive (`F1`); 30×30px `···` button invites mis-taps over covers (`F3`). (`F1, F3 -> 3`) |
| 6 | Recognition Rather Than Recall | **2 / 4** | No Shelf search, filter, or sort (`F4`); `#search-btn` searches notes only. (`F4 -> 3`) |
| 7 | Flexibility & Efficiency of Use | **1 / 4** | No drag-and-drop ingestion (`F5`), no Shelf filter/sort (`F4`), no keyboard shortcuts or grid navigation (`F10`). (`F4, F5, F10 -> 3`) |
| 8 | Aesthetic & Minimalist Design | **3 / 4** | Clean 2:3 cover grid and warm palette, held back by crowded mobile covers (`F3`), unwrapped `.shelf-bar` + duplicate `Add book` in empty state (`F7`). (`F3, F7, F8 -> 4`) |
| 9 | Error Recovery | **2 / 4** | 0-byte corrupted books are flagged, but there is no "Re-upload / Replace" recovery action and upload error toasts vanish (`F5`, `F8`). (`F5, F8 -> 3`) |
| 10 | Help & Documentation | **1 / 4** | No contextual explanation for `Observatory`, `Remove local download`, or supported formats (`covers.js` vs `fileInput` mismatch) (`F8`). (`F8 -> 2`) |
| **Total** | | **19 / 40** | **Needs Work — Tactile book-object visual core, undercut by broken dark mode, missing search/filter, and raw operational sheets** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Mostly authored, with utilitarian seams.** The 2:3 trade-ratio covers with spine-weighted `border-radius: 3px 7px 7px 3px`, muted botanical fallback tones, Literata serif titles, and "Reading" vs. subfolder grouping genuinely feel like a personal book library. The operational layer (`···` overlay, `☁ Cloud` pill, Book Details, Storage Breakdown, `confirm()`) breaks that authorship and reads like a bolted-on storage utility.
- **Static & Markup Audit (B)**: Caught **14 defects** (1 P0, 4 P1, 7 P2, 2 P3). **Strong A+B agreement** on: P0 dark-mode contrast failure in Storage Breakdown & Book Details badges (`F2`), undersized `30×30px` `.shelf-book-menu-btn` (`F3`), unwrapped `.shelf-bar` at 390px (`F7`), `URL.createObjectURL` memory leak (`F6`), and native `confirm()` dialogs (`F1`). **B-only catches**: missing `<main>` landmark on Shelf (`F11`), duplicate screen-reader book title on coverless books (`F12`), `.shelf-progress` missing `role="progressbar"` (`F12`), dynamic `<dialog>` sheets missing `aria-labelledby` (`F13`), view-switch/re-render focus gaps (`F13`), undefined `--bg-hover`/`--mono` tokens, and `.btn[disabled]` showing `cursor: progress`.
- **Visual Overlays**: Unavailable (`impeccable detect` binary not installed; no browser automation in this CLI session).

---

## Overall Impression

The Shelf's **book-grid aesthetic is genuinely warm and distinctive**, but its **operational chrome lags behind**. Fixing the P0 dark-mode contrast bug, making book deletion safe and reassuring (themed sheet + Undo + note-safety copy), fixing mobile header wrapping and touch targets, and adding lightweight Shelf filtering will immediately elevate the Shelf from utilitarian to cohesive.

## What's Working

1. **Tactile Book-Object Proportions & Fallback Covers** (`src/style.css:3028-3053`): 2:3 aspect ratio, asymmetric spine radius, soft drop shadow, and muted botanical tones make coverless books feel cloth-bound.
2. **"Reading" First, Subfolders Second** (`src/ui/shelf.js:315-321, 415-442`): Active books sorted by `updatedAt` surface naturally at the top.
3. **Viewport-Aware Lazy Cover Extraction** (`src/ui/shelf.js:322-331`, `src/covers.js`): `IntersectionObserver` (`400px` rootMargin) + `inflight` deduplication keep initial Shelf paint fast.

---

## Priority Issues

### P0 — Critical

- **F2 — Broken Dark Mode in Storage Breakdown & Book Details Badges** *(A + B · H4, Contrast)*  
  `src/style.css:2941-2964`, `src/style.css:3009-3017`  
  `.storage-breakdown-row` uses `background: var(--surface, #fff)` where `--surface` is undefined, rendering a `#fff` white card behind `#e3e7df` light text in dark mode (~1.2:1 contrast). `.badge-format`, `.badge-warning`, `.badge-danger`, and `.badge-success` hardcode dark-on-light hexes with `!important` (`#2e5b4f`, `#a82020`, `#1e7a44`), failing WCAG AA in dark mode.  
  **Fix**: Replace `var(--surface, #fff)` with `var(--card)` and replace hardcoded badge colors/`!important` with theme-aware tokens (`var(--action)`, `var(--danger)`, `var(--healthy)` + `color-mix()`).

### P1 — High

- **F1 — Destructive Book Delete Uses Native `confirm()`, No Undo, & No Note-Safety Reassurance** *(A + B · H3, H4, H5)*  
  `src/ui/shelf.js:125-135` (also `confirm()` at `188-190`, `241-243`)  
  Permanent deletion uses browser `confirm()` with no Undo window and no reassurance that linked highlights/notes survive.  
  **Fix**: Replace `confirm()` with `sheet({ title, danger: true, submit: 'Delete book' })` explicitly stating *"Your notes and highlights from this book will not be deleted"*, and defer deletion by 8–10s with an Undo toast.

- **F3 — Undersized `30×30px` Book Menu Button & Sub-44px Header Pills** *(A + B · H5, H8, Touch)*  
  `src/style.css:2862-2891`, `src/style.css:4960-4981`, `src/ui/shelf.js:354-378`  
  `.shelf-book-menu-btn` (`30×30px`) sits over the cover art next to `.shelf-cloud-badge`, inviting mis-taps on 2-column mobile grids. `.shelf-add-book-btn` and `.shelf-observatory-btn` are ~32px tall.  
  **Fix**: Expand hit areas to ≥44×44px (or move `···` into a clean metadata row below the cover) and use an SVG ellipsis icon.

- **F4 — No Search, Filter, or Sort on the Shelf** *(A · H6, H7)*  
  `src/ui/shelf.js:308-464`, `src/app.js:1594`  
  `#scope-btn` is hidden on Shelf and `#search-btn` searches notes only, leaving larger libraries without title/author filtering or sorting.  
  **Fix**: Add a lightweight client-side filter input (`Filter books…`) or status/source pills beneath `.shelf-bar` when `books.length > 6`.

- **F7 — `.shelf-bar` Does Not Wrap at 390px Mobile & Duplicates `Add book` in Empty State** *(A + B · H8, Responsive)*  
  `src/style.css:4943-4959`, `src/ui/shelf.js:407-412, 444-461`  
  `.shelf-bar` and `.shelf-bar-actions` lack `flex-wrap: wrap`, causing overflow/crushing at 390px. With 0 books, two competing `Add book` buttons appear simultaneously.  
  **Fix**: Add `flex-wrap: wrap` (or fold secondary buttons into `Actions ▾` below `520px`) and hide header `Add book`/`Actions ▾` when `!books.length`.

- **F11 — No Visible `<main>` Landmark When Shelf Is Active** *(B · A11y)*  
  `index.html:100-102`, `src/app.js:1591-1593`  
  `<main id="feed">` is hidden on Shelf while `<section id="shelf">` is a `<section>`, leaving screen-reader landmark navigation with no `<main>`.  
  **Fix**: Wrap `#feed`, `#shelf`, and `#notes` inside one `<main>` container (making `#feed` a `<section>`).

### P2 — Medium

- **F5 — No Drag-and-Drop Ingestion & Overwriting Multi-File Upload Toasts** *(A · H1, H7, H9)* — `src/ui/shelf.js:280-306`: Add `dragover`/`drop` on `#shelf` and an inline progress/error summary for multi-file adds.
- **F6 — Unrevoked `URL.createObjectURL(m.blob)` Memory Leak** *(A + B · Performance)* — `src/ui/shelf.js:340, 472`: Track and revoke object URLs on re-render (or cache one URL per `item.key`).
- **F8 — Book Details Omits Author & `Open Book`, Repeats Cache State, & Uses Jargon** *(A · H2, H8, H10)* — `src/ui/shelf.js:32, 46-59, 137-141, 457`: Render computed `author`, drop duplicate `Cache State:` row, replace `"Ingest an EPUB or PDF"` with `"Add an EPUB or PDF from this device"`.
- **F12 — Duplicate Screen-Reader Book Title & Non-Semantic `.shelf-progress`** *(B · A11y)* — `src/ui/shelf.js:339-350`: Add `aria-hidden="true"` to `.shelf-cover`; add `role="progressbar"` + `aria-valuenow`/`min`/`max` to `.shelf-progress`; wrap `☁` emoji in `aria-hidden="true"`.
- **F13 — Sheet `aria-labelledby`, `aria-haspopup`, & Focus Restoration Gaps** *(B · A11y)* — `src/ui/sheet.js:11-15`, `src/ui/shelf.js:354-368, 400-404`, `src/app.js:1589-1602`: Link `<dialog>` to its `<h2>` via `aria-labelledby`, add `aria-haspopup="menu"` on `Actions ▾`, focus `#shelf` on view switch, and add `data-key` to `menuBtn`.
- **F14 — Undefined `--bg-hover`/`--mono` Tokens & Inline Styles** *(B · CSS)* — `src/style.css:2746, 2937, 2971, 2984, 2995`, `src/ui/shelf.js:19, 284, 339, 349`: Define or replace undefined tokens, use `hidden: true` instead of `style="display:none;"`.

### P3 — Low

- **F9 — Flat Book Cover Hover & Missing `:focus-visible` Ring** *(A · H4, H6)* — `src/style.css:2849-2861, 3028-3038`: Add subtle hover lift and crisp `:focus-visible` outline on `.shelf-cover`.
- **F10 — No Shelf Keyboard Shortcuts or Grid Navigation** *(A · H7)* — Support `/` to focus Shelf filter when `app.view === 'shelf'`.
- **F15 — `.btn[disabled]` Shows `cursor: progress` & Tabbar SVGs Missing `aria-hidden="true"`** *(B)* — `src/style.css:839-842`, `index.html:105-107`: Use `cursor: not-allowed` on disabled buttons and add `aria-hidden="true"` to tabbar icons.

---

## Cognitive Load, Emotional Journey, & Persona Red Flags

- **Cognitive Load (3/8 checklist failures — Moderate)**: Duplicate `Add book` + always-visible `Observatory`/`Actions ▾` in empty state; no Shelf search/filter/sort for large libraries; `Cache State` repeated twice in Book Details.
- **Emotional Journey**: Strong tactile peak on the 2:3 book grid, undercut by dark-mode white-on-white shock in Storage Breakdown (`F2`), mobile mis-taps on `30×30px` `···` (`F3`), and anxious permanent-delete `confirm()` without note-safety reassurance (`F1`).
- **Key Persona Red Flags**:
  - *Power User (Alex)*: `/` opens Notes search instead of Shelf filter; no drag-and-drop; 3-step bulk migration.
  - *Accessibility-Dependent (Sam)*: No `<main>` landmark, unreadable dark-mode Storage Breakdown, duplicate coverless titles, `30×30px` menu button.
  - *Distracted Mobile User (Casey)*: Unwrapped `.shelf-bar` at 390px, mis-taps on cover `···` button.
  - *Archival Reader (Elena)*: Stark `confirm()` on delete with no mention of linked highlights/notes and no Undo; no "Re-upload" path for 0-byte books.

---

## Run Notes

- Initial critique ran without `impeccable detect` or browser automation; supplemented below with `impeccable-engine 0.1.51` and Playwright Chromium (`159.0.8154.6`).

---

## Supplementary Top-Up Pass (`impeccable detect` + Playwright)

- **Date**: 2026-12-17
- **Tools**: `impeccable detect --json index.html` (`impeccable-engine 0.1.51`) + Playwright Chromium `159.0.8154.6` via `python3 -m http.server 3456`

### Deterministic Detector (`impeccable detect --json index.html`)
- Shared `<dialog class="sheet">` elements (used by Shelf Book Details, Storage Breakdown, and Actions menus) trigger `cramped-padding` (no top inset), plus `low-contrast` (`4.1:1` green badge at `index.html:174`) and `dark-glow` (`#3f8f5a`).

### Live Playwright Verification (Desktop `1280×800` & Mobile `390×844`, Light & Dark)
- **Console / Runtime Errors**: `0` across all 4 viewport/theme combinations.
- **Horizontal Overflow**: `false` (`scrollWidth === clientWidth` at both `1280px` and `390px`).
- **Live Confirmations**:
  - `mainVisible: false` on all 4 runs (confirms `F11` — no visible `<main>` landmark when Shelf is active).
  - Desktop `.shelf-add-book-btn` (`118×30px`) and `.shelf-observatory-btn` (`139×30px`) are `30px` tall (confirms `F3`).
  - Mobile `390px`: `.shelf-bar` (`350×58px`) squeezes `.shelf-add-book-btn` to `86×46px` (forcing 2-line wrap) while `.shelf-observatory-btn` stays `139×30px` (confirms `F3` & `F7`).

