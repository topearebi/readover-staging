# Impeccable Design Critique — Readover Feed Surface

- **Date**: 2026-12-17
- **Target**: `readover-staging` — Feed surface (`index.html`, `src/style.css`, `src/feed.js`, `src/ui/card.js`, `src/filters.js`, `src/app.js`)
- **Surface Mode**: **Operate** (personal reading & note-taking PWA where losing/overwriting user text is the worst failure)
- **Method**: `dual-agent (A: 5d6efc5f · B: 4814d34d)`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **2 / 4** | Hidden scrollbars leave no queue position (`F6`), background sync drops Growth/Type filters (`F2`), no `aria-live` on filter/shuffle (`F12`). (`F2, F6 -> 3`) |
| 2 | Match Between System & Real World | **2 / 4** | "Water" means two different mutations on Seed vs. Note cards; botanical jargon lacks inline context (`F7`). (`F7 -> 3`) |
| 3 | User Control & Freedom | **2 / 4** | Tapping `Readover` or active `Feed` tab wipes the current queue with no undo (`F1`); `#scope-sheet` lacks one-tap Reset (`F4`). (`F1, F4 -> 3`) |
| 4 | Consistency & Standards | **2 / 4** | Note vs. book rail actions diverge (`F5`); non-semantic clickable `<h2>`/`<div>` card triggers (`F9`, A+B); single-key shortcuts fire on focused buttons/links (`F11`, B). (`F5, F9 -> 3`) |
| 5 | Error Prevention | **2 / 4** | "Water: add a thought" discards text on accidental dismiss (`F3`); brand/tab taps cause accidental reshuffles (`F1`). (`F1, F3 -> 3`) |
| 6 | Recognition Rather Than Recall | **2 / 4** | 100% icon-only `.rail` (`F5`), no open cue on unclipped short notes (`F5`), undocumented keyboard shortcuts (`F8`). (`F5, F8 -> 3`) |
| 7 | Flexibility & Efficiency of Use | **3 / 4** | Rich keyboard & gamepad support, but `O`, `E`, `W`, `/`, `←/→` are missing from Settings docs (`F8`). (`F8 -> 4`) |
| 8 | Aesthetic & Minimalist Design | **3 / 4** | Calm paper-and-serif canvas, held back by `#scope-sheet` density (`F4`) and asymmetrical desktop/mobile card padding (`F10`, `F14`). (`F4, F10 -> 4`) |
| 9 | Error Recovery | **3 / 4** | Inline `renderError()` retry card isolates failures cleanly; raw `err.message` could be mapped to plain language. |
| 10 | Help & Documentation | **2 / 4** | Good Garden/Keyboard docs in Settings, but none contextual to the Feed (`F7`, `F8`). (`F7, F8 -> 3`) |
| **Total** | | **23 / 40** | **Fair — Strong editorial foundation, held back by high-stakes UX traps and a11y gaps** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Authored for Readover, with one borrowed social-feed trope creating friction.** The `#e8ebe3` paper ground, Literata variable serif, `34rem` reading measure, highlighter-swipe yellow (`#f3d54a`), "On this day" memory lines, and finite-session break/end cards feel genuinely crafted for a personal reading workspace. The one dissonance is the `100dvh` snap-scroll + right-hand icon-only `.rail` (`reels-style`), which brings TikTok-like ambiguity and accidental-wipe risks into a calm, high-trust notes app.
- **Static & Markup Audit (B)**: `node lint-css.js` and `node lint-no-undef.js` both **passed** (0 errors), but static inspection caught **12 concrete defects** (3 P1, 6 P2, 3 P3). **A+B agreement**: both independently flagged non-semantic clickable `<h2>`/`<div>` card triggers (`F9`). **B-only catches**: undefined `--accent` CSS token breaking Hub card hover (`F10b`), global single-key shortcuts firing on focused buttons/links (`F11`), missing `<h1>` landmark, missing `aria-live` announcements, `34px` `.slide-nav` touch targets, non-semantic `<div class="book-progress">`, and inline `style` attributes relying on `'unsafe-inline'`.
- **Visual Overlays**: Unavailable (`impeccable detect` binary not installed; no browser automation in this CLI session).

---

## Overall Impression

Readover's Feed already has something rare: **genuine editorial character and humane pacing**. It does not need a visual redesign—it needs to **protect user trust** (stop accidental queue wipes, stop silent filter drops on sync, and prevent losing typed thoughts on modal dismiss) and **bring keyboard/touch/a11y polish** up to the same standard as the typography.

## What's Working

1. **Typographic & Material Restraint** (`src/style.css:27-56`): Warm paper ground, Literata serif, `34rem` measure, and a single yellow highlighter accent create an unmistakable reading-lamp feel.
2. **Humane Pacing & Finite Sessions** (`src/app.js:210-227, 279-286`): Break suggestions and a finite end-card ("You've revisited N today") respect attention instead of trapping users in infinite scroll.
3. **Resilient Per-Card Hydration** (`src/ui/card.js:14-44, 419-438`): `IntersectionObserver` hydration keeps scrolling fast and isolates card failures into inline retry cards.

---

## Priority Issues

### P1 — High (Fix First)

- **F1 — Accidental Queue Wipe on Brand or Active Tab Tap** *(A · H3, H5)*  
  `index.html:80`, `src/app.js:1552-1555`, `src/app.js:1603`  
  Tapping `#brand` or `#tab-feed` while on the Feed immediately calls `reload()`, destroying the current queue and reading position with no undo.  
  **Fix**: Scroll smoothly to top if `feedEl.scrollTop > 40`; only reshuffle via an explicit Shuffle action / `R` key (or when already at top), with a toast.

- **F2 — Background Sync Silently Drops Active Growth & Type Filters** *(A · H1, H5)*  
  `src/app.js:385-399`  
  `refreshQueue()` omits `growth: feedGrowth` and `types: typeList(feedTypes)` when calling `buildQueue()`, so newly appended cards ignore active filters while the scope chip still claims they are active.  
  **Fix**: Pass `growth` and `types` from `store.getPrefs()` in `refreshQueue()`, matching `reload()`.

- **F3 — "Water: Add a Thought" Sheet Risks Silent Text Loss on Dismiss** *(A · H3, H5)*  
  `src/app.js:640-662`  
  Clicking the backdrop or pressing `Esc` closes the sheet and discards typed text with no warning or draft persistence.  
  **Fix**: Save in-progress text to `sessionStorage` keyed by `readover.draft.water.${item.key}` on `input` (cleared on save) and restore on reopen; guard dismiss when non-empty.

- **F9 — Non-Semantic Clickable `<h2>`/`<div>` Card Triggers Block Keyboard Users** *(A + B · H4, A11y)*  
  `src/ui/card.js:205-223`, `src/ui/card.js:258-290`  
  Note titles, previews, and carousel slides attach `click` handlers to non-focusable `<h2>`/`<div>` elements, and note cards have no `Open` button in `.rail`. Keyboard/AT users cannot open unclipped short notes via Tab.  
  **Fix**: Put a native `<button type="button" class="card-title-btn">` inside `<h2>` (with `:focus-visible` styling) or add an explicit focusable "Open" control.

- **F10b — Undefined CSS Token `--accent` Breaks Hub Card Backlink Hover** *(B · CSS)*  
  `src/style.css:3696-3699` (also lines `3369`, `3376`, `3887–3889`, `4027`)  
  `var(--accent)` is used in `color-mix()` and `border-color`, but `:root` defines `--action`, not `--accent`, silently dropping hover styles.  
  **Fix**: Replace `var(--accent)` with `var(--action)` (or alias `--accent: var(--action)` in `:root`).

- **F11 — Single-Key Global Shortcuts Fire on Focused `<button>`/`<a>` Elements** *(B · H4, WCAG 2.1.4)*  
  `src/app.js:1425-1469`  
  Pressing `r`, `x`, `s`, `n`, or `/` while focused on topbar/tabbar/rail buttons triggers Feed actions (e.g., hiding a card or reshuffling).  
  **Fix**: Ignore single-key shortcuts when focus is inside `.topbar`/`.tabbar` or provide a setting to disable single-key shortcuts.

### P2 — Medium

- **F4 — `#scope-sheet` Overloads Working Memory & Lacks One-Tap Reset** *(A · H3, H6, H8)* — `index.html:112-141`: 5 filter dimensions shown flat at once. Tuck `Library`/`Folder`/`Growth`/`Types` under a collapsible `<details>` (auto-open when active) and add a `Reset` button.
- **F5 — Icon-Only `.rail` & Inconsistent Note vs. Book Actions** *(A · H4, H6)* — `src/ui/card.js:56-113`: Add compact micro-labels to rail icons, remove duplicate `Open` from book rails, and add a subtle `Open note` cue on unclipped short notes.
- **F6 — Hidden Scrollbars Leave No Queue Position** *(A · H1)* — `src/style.css:298-309`: Add a subtle `3 / 42` counter or 2px progress hairline.
- **F7 — Overloaded "Water" Verb & Unexplained Botanical Jargon** *(A · H2, H10)* — `src/ui/card.js:71, 228`: Differentiate Seed-card `"Turn into insight"` from Note-card `"Add thought"`, and add 1-line subtitles for Growth states.
- **F8 — Undocumented Keyboard Shortcuts** *(A · H7, H10)* — `index.html:595-609`: Sync `O`, `E`, `W`, `/`, `←/→` into Settings docs and bind `?` on the Feed.
- **F12 — Missing `<h1>` Landmark & `aria-live` Announcements** *(B · A11y)* — `index.html:79-108`: Add `<h1 class="sr">Reading feed</h1>` and a polite `aria-live` status for filter/shuffle counts.
- **F13 — Sub-44px Touch Targets on Carousel & Card Controls** *(B · Responsive)* — `src/style.css:3618-3627`: `.slide-nav` is `34×34px`; `.more`, `.hl-from`, and `.brand` are also under 44px tall.
- **F14 — Tight 390px Mobile Measure (`~294px`) & Non-Semantic Book Progress Bar** *(B · Responsive, A11y)* — `src/style.css:310-321`, `src/ui/card.js:385`: Tighten mobile card padding at `max-width: 480px`; use `<progress>` or `role="progressbar"` for `.book-progress`; reduce inline `style` attributes in `card.js`.

### P3 — Low

- **F10 — Asymmetrical Desktop Card Padding** *(A · H8)* — `src/style.css:318`: Symmetric `padding-inline: 72px` at `min-width: 760px` centers the reading column.
- **F15 — Missing `aria-hidden="true"` on Decorative SVGs, Hardcoded Cover Hexes, & Dead `#star-filter` Rule** *(B)* — `index.html:105-107`, `src/ui/card.js:410`, `src/style.css:290-295`.

---

## Cognitive Load, Emotional Journey, & Persona Red Flags

- **Cognitive Load (3/8 checklist failures — Moderate)**: `#scope-sheet` exposes 5 filter dimensions simultaneously (and `⋯` note menu lists up to 6 ungrouped actions); unlabeled `.rail` icons and missing queue position tax working memory.
- **Emotional Journey**: Strong editorial opening and humane finite-session ending, interrupted by three sharp friction valleys—accidental queue wipe (`F1`), mid-thought loss on Water dismiss (`F3`), and "Water" metaphor ambiguity (`F7`).
- **Key Persona Red Flags**:
  - *Power User (Alex)*: Undocumented shortcuts (`F8`), no `?` overlay, 5-section filter sheet with no reset (`F4`).
  - *Accessibility-Dependent (Sam)*: Non-focusable note card triggers (`F9`), no `<h1>` or `aria-live` (`F12`), single-key shortcuts firing on buttons (`F11`).
  - *Distracted Mobile User (Casey)*: Top-right filter/search out of thumb zone, accidental reshuffle (`F1`), lost thought on dismiss (`F3`), 34px carousel arrows (`F13`).
  - *Highlight Collector (Maya) & Digital Gardener (Devon)*: Sync silently drops Growth/Type filters (`F2`), overloaded "Water" verb (`F7`), no remaining-count indicator (`F6`).

---

## Run Notes

- Initial critique ran without `impeccable detect` or browser automation; supplemented below with `impeccable-engine 0.1.51` and Playwright Chromium (`159.0.8154.6`).
- Existing lints passed (`node lint-css.js`, `node lint-no-undef.js`).

---

## Supplementary Top-Up Pass (`impeccable detect` + Playwright)

- **Date**: 2026-12-17
- **Tools**: `impeccable detect --json index.html` (`impeccable-engine 0.1.51`) + Playwright Chromium `159.0.8154.6` via `python3 -m http.server 3456`

### Deterministic Detector (`impeccable detect --json index.html`) — 7 Warnings
- **F16 — Cramped top padding on `<dialog class="sheet">` (`cramped-padding`, P2)**: `index.html:112` (`#scope-sheet`, directly on Feed) and 4 other sheet dialogs (`144, 616, 704, 750`) have children flush against the top edge with no top inset.
- **F17 — Low-contrast green status badge (`low-contrast`, P2)**: `index.html:174` — `4.1:1` (needs `4.5:1` for WCAG AA) on `#15803d` text over `#dceedf` (and 3 similar instances).
- **F18 — Zero-offset box-shadow glow (`dark-glow`, P3)**: `src/style.css` — zero-offset box-shadow glow `#3f8f5a`.

### Live Playwright Verification (Desktop `1280×800` & Mobile `390×844`, Light & Dark)
- **Console / Runtime Errors**: `0` across all 4 viewport/theme combinations.
- **Horizontal Overflow**: `false` (`scrollWidth === clientWidth` at both `1280px` and `390px`).
- **Computed Theme Tokens**: Light `rgb(232, 235, 227)` / `rgb(29, 35, 32)` and Dark `rgb(20, 24, 22)` / `rgb(227, 231, 223)` apply cleanly.
- **Live Confirmations**: `h1Count: 0` (confirms `F12`), `#brand` rendered height `41px` (just under 44px, confirms `F13`), `#scope-btn` rendered height `44px` (passes).

