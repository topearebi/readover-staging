# Impeccable Design Critique — Readover Settings Surface

- **Date**: 2026-12-18
- **Target**: `readover-staging` — Settings surface (`#settings-sheet`, `#edit-source-sheet`, `#setup-sheet`, `src/ui/settings.js`, `src/ui/setup.js`, `src/ui/diagnostics.js`, `src/style.css`)
- **Surface Mode**: **Operate** (high-stakes configuration: storage connections, credentials, sync, data export/reset)
- **Method**: `dual-agent (A: 9d1daf17 · B: bf62ab99) + Playwright Chromium 159.0.8154.6`

---

## Design Health Score

| # | Heuristic | Score | Key Issue & Next-Point Path |
|---|-----------|-------|-----------------------------|
| 1 | Visibility of System Status | **2 / 4** | `#edit-source-sheet` lacks inline validation/errors (`F1`); `showForm()` fires inside closed `<details>` (`F5`); missing `aria-live` on `#token-status`/`#sync-info`/`#storage-info` (`F16`). (`F1, F5, F9 -> 3`) |
| 2 | Match Between System & Real World | **2 / 4** | Fake test buttons in *Export & Sharing* (`F3`), duplicated/contradictory Shortcuts guides (`F6`), clickable `<p id="storage-info">` (`F8`), raw PKCE/CORS/SigV4 jargon. (`F3, F6, F8 -> 3`) |
| 3 | User Control & Freedom | **3 / 4** | Good tablist & Esc/close support; `#clear-books-btn` wipes blobs with zero confirmation (`F2`); 5 destructive actions use native `confirm()` (`F10`). (`F2, F10 -> 4`) |
| 4 | Consistency & Standards | **2 / 4** | Unclosed `<section>` in Tab 1 (`F4`, A+B); undefined `var(--text)` on `.settings-tab` (`F7`); hardcoded `.source-type-pill` colors fail light/dark contrast (`F15`); sub-44px touch targets (`F11`). (`F4, F7, F11 -> 3`) |
| 5 | Error Prevention | **2 / 4** | Conflicting credential-field logic in `#edit-source-sheet` (`F1`); zero confirmation on `#clear-books-btn` (`F2`); Dropbox token silently overwrites existing Dropbox source (`F12`). (`F1, F2, F12 -> 3`) |
| 6 | Recognition Rather Than Recall | **3 / 4** | Live path previews in *Garden* shine; undermined by duplicate Shortcuts guides (`F6`) and disguised clickable `<p id="storage-info">` (`F8`). (`F6, F8 -> 4`) |
| 7 | Flexibility & Efficiency of Use | **3 / 4** | Proper ARIA tablist with arrow/Home/End keys; `.settings-tabs` clips on 390px mobile with no scroll cue (`F13`, Playwright-confirmed). (`F13 -> 4`) |
| 8 | Aesthetic & Minimalist Design | **2 / 4** | Fake demo cards dominate *Reading & Export* (`F3`), System Diagnostics is over-promoted as `btn-primary` (`F14`), 14 inline `style` attributes (`F7`). (`F3, F7, F14 -> 3`) |
| 9 | Error Recovery | **2 / 4** | High-stakes connection errors vanish in transient toasts with no inline `role="alert"` (`F1`, `F9`). (`F1, F9 -> 3`) |
| 10 | Help & Documentation | **3 / 4** | Warm, clear `#setup-sheet` and Garden guides; undermined by contradictory Shortcuts URLs (`F6`). (`F6 -> 4`) |
| **Total** | | **24 / 40** | **Fair — Authored Garden & Setup copy, undercut by P0 data/credential traps and developer-admin chrome** |

---

## Design Specificity Verdict

- **LLM Assessment (A)**: **Split personality — authored in the Garden, generic developer admin panel in Sources & App.** `#setup-sheet` (*"Keep your notes safe"*) and the *Garden* live path previews feel warm and uniquely Readover. *Sources & Sync*, *Reading & Export* (3 fake test buttons + `window.print()` on the Settings modal), and *App & Device* (a 15-test System Diagnostics runner as the sole `btn-primary`) read like a developer prototype.
- **Static & Detector Audit (B)**:
  - `impeccable detect --json index.html`: **4 warnings directly on Settings** — `low-contrast` (`4.1:1` on `.source-type-pill.writeable` at `index.html:174`, and 3 more) and `cramped-padding` on `#settings-sheet` (`144`), `#edit-source-sheet` (`616`), and `#setup-sheet` (`750`).
  - Static audit caught **14 defects** (2 P0, 4 P1, 5 P2, 3 P3). **Strong A+B agreement** on: unclosed `<section class="settings-group">` in Tab 1 (`F4`), clickable `<p id="storage-info">` (`F8`), `showForm()` focusing inside closed `#accordion-github` (`F5`), sub-44px touch targets (`F11`), 14 inline styles (`F7`), and clipped `.settings-tabs` on 390px (`F13`). **B-only catches**: dark-mode contrast collapse on `.source-type-pill` (`F15`), missing `aria-live` on `#token-status`/`#sync-info`/`#storage-info` (`F16`), `#edit-source-sheet` `.field-pair` staying 2-column on ≤600px mobile (`F17`), `.source-detail` overflow risk, and generic repeated `Refresh`/`Edit`/`Remove` button labels.
- **Live Playwright Verification (`1280×800` & `390×844`, Light & Dark)**: `0` console/page errors, `0` dialog horizontal overflow. Confirmed all 4 `.settings-tab` buttons measure `36px` tall (`F11`) and total `475px` wide on `390px` mobile (`F13`).

---

## Overall Impression

Settings has **great bones** (proper ARIA tablist, live Garden path previews, calm `#setup-sheet` copy), but it currently mixes **finished user-facing craft** with **unfinished developer scaffolding** (fake export test buttons, primary-CTA diagnostics, unclosed HTML `<section>`, zero-confirm blob wipe). Cleaning up the P0/P1s will make Settings feel as calm and trustworthy as the rest of Readover.

## What's Working

1. **Live Path Interpolation in Garden** (`src/ui/settings.js:856-864, 938-956`): Typing folder names immediately updates `#notes-hierarchy-hint` and `#attachments-dest-hint`.
2. **Authoring-First Copy in `#setup-sheet`** (`index.html:750-795`): Plain-English risk framing and a 3-step flow make cloud sync feel safe.
3. **Keyboard-Accessible Tablist** (`src/ui/settings.js:89-104`): Full `role="tablist"`, `aria-selected`, roving `tabindex`, and Arrow/Home/End navigation.

---

## Priority Issues

### P0 — Critical

- **F1 — `#edit-source-sheet` Lacks Validation/Errors & Has Conflicting Credential Logic** *(A · H1, H5, H9)*  
  `index.html:616-701`, `src/ui/settings.js:241-419`  
  Pre-populates `credInput.value = src.token` while placeholder says `leave blank to keep current`, has no `#edit-source-error` container, and runs no connectivity check before saving.  
  **Fix**: Leave `credInput.value = ''` when a token exists (with a *"Token saved"* pill + optional *"Clear token"*), add `<div id="edit-source-error" class="hint err" role="alert" hidden>`, and validate/test before closing.

- **F2 — "Remove Downloaded Books" Wipes All Local Blobs With Zero Confirmation** *(A · H3, H5)*  
  `index.html:582`, `src/ui/settings.js:1072-1077`  
  Single tap on `#clear-books-btn` immediately deletes all `store.blobs` without confirmation or warning about device-only files.  
  **Fix**: Show a calm confirmation sheet stating exact count/MB to be freed, reassuring that cloud copies and reading progress are untouched, and skipping/warning on device-only blobs.

- **F4 — Unclosed `<section class="settings-group">` in `#tab-sources`** *(A + B · H4, Semantic HTML)*  
  `index.html:166-409`  
  `<section class="settings-group">` ("Connect a Source") is never closed before `#sync-group` (L396), nesting Sync inside Connect a Source.  
  **Fix**: Add `</section>` after `</div>` at `index.html:394`.

- **F8 — Non-Interactive `<p id="storage-info">` Used as a Clickable Button** *(A + B · H2, H6, A11y)*  
  `index.html:580`, `src/ui/settings.js:1094-1102`  
  Attaches `info.onclick` to a `<p>` element with no `tabindex`, `role`, or keyboard handler.  
  **Fix**: Render a dedicated `<button type="button" class="btn btn-quiet">Request persistent storage</button>` when `!persisted`.

### P1 — High

- **F3 — "Export & Sharing" Contains Fake Test Buttons & "Print Dialog" Prints the Settings Modal** *(A · H2, H8)* — `index.html:516-537`, `src/ui/settings.js:1005-1042`: Replace the 3 test cards with real export actions (*Export all notes as Markdown (.zip)*, *Export highlights*) and move Apple Shortcuts to the single Clipping section.
- **F5 — First-Run `showForm()` Focuses Input Inside Collapsed `#accordion-github`** *(A + B · H1, Focus)* — `src/ui/settings.js:443-460, 1159`: Open `#accordion-github` before focusing, or let the empty state present provider choices cleanly.
- **F6 — Duplicated & Contradictory Apple Shortcuts Guides Across Two Tabs** *(A · H2, H6, H10)* — `index.html:532-535` (`readover://clip`) vs `index.html:554-565` (`#clip`): Consolidate into one accurate guide.
- **F7 — Undefined `var(--text)` on `.settings-tab` & 14 Inline `style="..."` Attributes** *(A + B · H4, H8)* — `src/style.css:4691-4710`, `index.html:184-533`: Use `var(--muted)` / `var(--ink)` on `.settings-tab` and extract inline styles into classes.
- **F15 — Hardcoded `.source-type-pill` Colors Fail WCAG AA in Light (`4.1:1`) & Dark (`~2.6:1`)** *(B + `impeccable detect` · Contrast)* — `src/style.css:4793-4800`, `index.html:174`: Replace `#15803d`/`#a16207` with theme-aware tokens ≥4.5:1 in both themes.
- **F16 — Missing `aria-live="polite"` on `#token-status`, `#sync-info`, `#storage-info`** *(B · A11y)* — `index.html:245, 403, 580`.

### P2 — Medium

- **F9 — Transient Toasts for Connection Errors & Missing Row Busy State on `Refresh`** *(A · H1, H9)* — `src/ui/settings.js:158, 499-746`.
- **F10 — Five Native `window.confirm()` Dialogs in Settings** *(A · H3, H4)* — `src/ui/settings.js:161, 227, 793, 1066, 1079`: Replace with reusable `confirmSheet()`.
- **F11 — Sub-44px Touch Targets (`.settings-tab` 36px, `.preset-chip` 24px, `.source-actions button` 33px, export buttons 24px inside `<h4>`)** *(A + B + Playwright)* — `src/style.css:1074, 4683, 4769`, `index.html:521-533`.
- **F12 — Connecting a Dropbox Token Silently Overwrites Existing Dropbox Source** *(A · H5)* — `src/ui/settings.js:600-612`.
- **F17 — `#edit-source-sheet` `.field-pair` Stays 2-Column on Mobile (≤600px), `.source-detail` Overflow, & Generic `Refresh`/`Edit`/`Remove` Labels** *(B)* — `src/style.css:1047-1063, 6080-6088`, `src/ui/settings.js:152-236`.

### P3 — Low

- **F13 — `.settings-tabs` Clips 4th Tab on 390px Mobile With No Scroll Cue** *(A + B + Playwright)* — `src/style.css:4660-4678`: Shorten labels (`Sources`, `Garden`, `Reading`, `App`) or add fade mask.
- **F14 — System Diagnostics Over-Promoted as Sole `btn-primary` in *App & Device*** *(A · H8)* — `index.html:587-593`: Demote to quiet button inside an *Advanced* disclosure.
- **F18 — `role="tablist"` on `<nav>`, Decorative SVGs Missing `aria-hidden="true"`, Missing `type="button"`, `transition: all`** *(B)* — `index.html:148-151`, `src/style.css:4694`.

---

## Cognitive Load, Emotional Journey, & Persona Red Flags

- **Cognitive Load (4/8 failures — High)**: 5 equal storage providers in *Sources*, 7 simultaneous routing fields in *Garden*, 5 unrelated domains in *App & Device*, and fake test cards dominating *Reading & Export*.
- **Emotional Journey**: Strong calm peaks in `#setup-sheet` and Garden live path previews; sharp anxiety valleys on zero-confirm `#clear-books-btn` (`F2`), pre-filled credential confusion (`F1`), and native `confirm()` dialogs (`F10`).
- **Key Persona Red Flags**:
  - *First-Timer (Jordan)*: 5 equal provider accordions with PKCE/CORS/SigV4 jargon; clicking *Print Dialog* prints the Settings modal (`F3`).
  - *Accessibility-Dependent (Sam)*: Unreachable `<p id="storage-info">` button (`F8`), unclosed `<section>` (`F4`), missing `aria-live` (`F16`).
  - *Distracted Mobile User (Casey)*: Clipped 4th tab (`F13`), sub-44px buttons (`F11`), accidental zero-confirm blob wipe (`F2`).
  - *Offline Gardener (Elena) & Multi-Device Collector (Tariq)*: Pre-filled token anxiety (`F1`), no real *Export all notes (.zip)* in Reading & Export (`F3`), silent Dropbox overwrite (`F12`).

---

## Run Notes

- Ran full dual-agent critique (`Assessment A` + `Assessment B`), `impeccable detect --json index.html` (`impeccable-engine 0.1.51`), and Playwright Chromium `159.0.8154.6` across `1280×800` and `390×844` in light & dark modes.
- `readover-staging` code was not modified (read-only critique).
