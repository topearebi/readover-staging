---
name: Readover
description: "A reading lamp and herbarium for your own notes — a local-first PWA built for calm rereading, highlighting, and tending personal knowledge."
colors:
  # Shared tokens — ui-themes 2.1, theme "earthy-forest" (day values shown;
  # the night block ships with the theme). Normative source:
  # vendor/ui-themes/tokens/contract.css + themes/earthy-forest/tokens.css.
  # The trailing comment gives the canonical ui-themes name: app CSS consumes
  # that name, never a hex. The aliases in src/style.css:31-52 map the app's
  # short vocabulary (--paper/--card/--ink/--action/--marker/--healthy/…) here.
  spruce-action: "oklch(42.0% 0.095 148)"        # --accent
  spruce-action-hover: "oklch(36.0% 0.092 148)"  # --accent-hover
  spruce-action-ink: "oklch(98.0% 0.008 102)"    # --accent-ink (text on the fill)
  spruce-action-tint: "oklch(90.5% 0.032 145)"   # --accent-soft

  # Secondary — Highlighter & Favourite (The One Loud Thing)
  highlighter-marker: "oklch(91.0% 0.065 96)"      # --highlight-bg
  highlighter-marker-ink: "oklch(24.0% 0.035 75)"  # --status-warn-ink
  amber-star: "oklch(79.0% 0.135 82)"              # --status-warn

  # Botanical lifecycle & status. ui-themes gives every status a fill and an
  # "-ink" for text on that fill; "-text" variants are for wording on a surface
  # (they are not backgrounds). There are no per-status "-bg"/"-border" tokens.
  healthy-ink: "oklch(47.0% 0.085 176)"  # --status-ok   (tinted via color-mix)
  thirsty-ink: "oklch(79.0% 0.135 82)"   # --status-warn
  wilting-ink: "oklch(40.0% 0.140 28)"   # --status-err
  danger-fill: "oklch(40.0% 0.140 28)"   # --status-err  (destructive fill)
  danger-ink: "oklch(98.5% 0.006 28)"    # --status-err-ink

  # Neutrals — Operate shell (surfaces & ink). Colour and mode come from
  # ui-themes; the shell and the reader sheet are the app's two layers.
  sage-shell: "oklch(96.0% 0.012 102)"          # --bg-canvas
  linen-surface: "oklch(98.5% 0.008 102)"       # --bg-surface
  sage-sunken: "oklch(92.0% 0.014 102)"         # --bg-sunken
  forest-ink: "oklch(24.0% 0.024 145)"          # --text-primary
  lichen-muted: "oklch(39.0% 0.026 140)"        # --text-secondary
  moss-faint: "oklch(47.0% 0.022 130)"          # --text-muted
  sage-border: "oklch(85.0% 0.018 105)"         # --border-subtle
  sage-border-strong: "oklch(57.0% 0.028 125)"  # --border-strong
  scrim-overlay: "rgba(24, 34, 24, 0.42)"     # --bg-scrim (day)

  # Neutrals — Layer 2: Read & Write Sheet (Warm Archival Paper + Reader Themes)
  archival-sheet: "#fbf9f5"
  archival-ink: "#1c1917"
  archival-muted: "#57524c"
  archival-border: "#e2ded6"
  archival-marker: "#fef08a"

  sepia-sheet: "#f4ecd8"
  sepia-chrome: "#ede3cc"
  sepia-ink: "#433422"
  sepia-muted: "#695640"
  sepia-border: "#d8cdb4"
  sepia-link: "#7a4715"
  sepia-marker: "#e6c888"

  charcoal-sheet: "#1e1e1d"
  charcoal-chrome: "#181716"
  charcoal-surface: "#242220"
  charcoal-ink: "#e7e5e4"
  charcoal-muted: "#a8a29e"
  charcoal-border: "#36332f"
  charcoal-link: "#8dbfaa"
  charcoal-marker: "#3e4c3a"

  night-sheet: "#000000"
  night-surface: "#111111"
  night-ink: "#cccccc"
  night-muted: "#999999"
  night-border: "#242424"
  night-link: "#7ab38e"
  night-marker: "#2a3328"

  # Cloth-Bound Fallback Book Cover Tones
  cover-pine: "#2e5b4f"
  cover-umber: "#5a4632"
  cover-indigo: "#3b4a63"
  cover-oxblood: "#6b3b3b"
  cover-olive: "#4a5530"
  cover-plum: "#40384f"
  cover-cloth-ink: "#f5f3ea"

typography:
  # Fixed rem scale for Operate chrome (~1.15–1.2 step ratio)
  ui-xs:
    fontFamily: "'Cabin', 'Avenir Next', system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.01em"
  ui-sm:
    fontFamily: "'Cabin', 'Avenir Next', system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  ui-base:
    fontFamily: "'Cabin', 'Avenir Next', system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  ui-control:
    fontFamily: "'Cabin', 'Avenir Next', system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  ui-tabular:
    fontFamily: "'Cabin', 'Avenir Next', system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
    fontFeature: "'tnum'"

  # Editorial & Reading voice (Self-hosted Literata variable serif)
  title-brand:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title-section:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title-view:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title-document:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  prose-body:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  writer-body:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: "0em"
  quote-display:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 450
    lineHeight: 1.4
    letterSpacing: "-0.015em"
  quote-long:
    fontFamily: "'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "1.375rem"
    fontWeight: 450
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  mono-code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"

rounded:
  sm: "8px"        # --radius-sm (0.5rem): micro elements, wells
  md: "14px"       # --radius-md (0.875rem): controls, inputs, tabs
  lg: "22px"       # --radius-lg (1.375rem): cards, drawers, dialogs
  pill: "9999px"   # --radius-pill
  book-spine: "3px 7px 7px 3px"
  circle: "50%"

spacing:
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  3xl: "40px"
  4xl: "48px"
  topbar-height: "52px"
  tabbar-height: "56px"
  touch-min: "44px"
  measure-feed: "62ch"
  measure-read: "68ch"

components:
  button-primary:
    backgroundColor: "{colors.spruce-action}"
    textColor: "{colors.spruce-action-ink}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.spruce-action-hover}"
    textColor: "{colors.spruce-action-ink}"
  button-secondary:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.lichen-muted}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.danger-fill}"
    textColor: "{colors.spruce-action-ink}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.lichen-muted}"
    rounded: "{rounded.md}"
    width: "44px"
    height: "44px"
  button-icon-hover:
    backgroundColor: "{colors.sage-sunken}"
    textColor: "{colors.forest-ink}"
  input-field:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    typography: "{typography.ui-base}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
    height: "44px"
  search-bar:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    typography: "{typography.ui-base}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  tab-segment:
    backgroundColor: "transparent"
    textColor: "{colors.lichen-muted}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  tab-segment-active:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
  growth-pill:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.lichen-muted}"
    typography: "{typography.ui-sm}"
    rounded: "{rounded.pill}"
    padding: "4px 10px 4px 8px"
  filter-pill:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
    height: "44px"
  card-surface:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.lg}"
    padding: "20px"
  citation-callout:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.archival-ink}"
    rounded: "{rounded.lg}"
    padding: "16px 20px"
  floating-action-bar:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.lg}"
    padding: "6px 8px"
  selection-bar:
    backgroundColor: "{colors.forest-ink}"
    textColor: "{colors.sage-shell}"
    rounded: "{rounded.lg}"
    padding: "6px 8px"
  selection-mark-btn:
    backgroundColor: "{colors.highlighter-marker}"
    textColor: "{colors.highlighter-marker-ink}"
    typography: "{typography.ui-control}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  drawer-panel:
    backgroundColor: "{colors.linen-surface}"
    textColor: "{colors.forest-ink}"
    width: "440px"
  toast-banner:
    backgroundColor: "{colors.forest-ink}"
    textColor: "{colors.sage-shell}"
    typography: "{typography.ui-sm}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
---

# Design System: Readover

## Overview

**Creative North Star: "The Reading Lamp & Herbarium"**

Readover is an offline-first, zero-build personal knowledge PWA whose sole purpose is ensuring that notes are never lost, that they are reread and reused as sources, and that stored knowledge is tended like a living herbarium rather than left to rot (`docs/decisions/0019-purpose.md`). Visually and structurally, Readover is a quiet study desk meeting a botanical archive: **Operate** surfaces (Feed triage, Shelf, Notes index, Knowledge Observatory, Settings) sit on the shared `ui-themes` canvas and surfaces (theme `earthy-forest`: `--bg-canvas` / `--bg-surface`) with crisp, standard platform controls, while **Read & Write** surfaces (Note Reader, EPUB/PDF viewers, Authoring Canvas) step deliberately onto the app's own warm archival paper sheet (`#fbf9f5` light / `#1e1e1d` dark, or the user's chosen reader theme) so opening a text feels like pulling a real sheet under a lamp.

Across every surface, the visual world lends **four things and only four things**: type, palette, density, and a two-part signature move—the **painted yellow highlighter swipe** on captured passages and the **botanical growth pill** (`Seed → Sprout → Sapling → Tree`, plus `Done` and `Pruned`). The world never supplies the navigation model or invents exotic controls. Because losing or silently overwriting user text is Readover's worst possible failure (`AGENTS.md`), earned familiarity, semantic clarity, and reversible interactions always outrank novelty.

This specification supersedes ad-hoc legacy patterns in `src/style.css` and reconciles all seven surface critiques (`docs/design-critiques/*.md`) against first-principles product craft:
- **No social-feed costumes**: retires the TikTok/Reels-style icon-only `.rail` in favor of labeled inline card actions, keeping Readover's finite reading sessions and humane pacing without ambiguous icons or accidental queue wipes.
- **No modal-as-first-thought**: promotes multi-tab **Settings** and **Knowledge Observatory** out of cramped `<dialog>` modals to full views or wide side drawers, reserving `<dialog>` strictly for confirmations, pickers, and quick capture.
- **No craft-floor anti-patterns**: bans uppercase kickers/eyebrows above headings, one-sided colored bars on rounded boxes, zero-offset neon glows, decorative `backdrop-filter: blur()` on static chrome, nested cards, hero-metric SaaS grids, and Unicode/emoji standing in for icons.
- **No cold bibliometric or developer chrome**: speaks in plain botanical and editorial language everywhere, never surfacing raw graph-theory jargon (*Network Density*, *Downstream Citation Yield*), fake test buttons, or browser-native `window.confirm()` alerts.

**Key Characteristics:**
- **Shared theme system, app-owned layout**: palette, day/night mode, contrast floors, radii, type scale and motion budgets come from `ui-themes` (`data-theme` × `data-mode`); Readover owns layout, component anatomy, and its own reader sheets.
- **Two-layer surface model**: the shared Operate shell (`--bg-canvas` / `--bg-surface`) sits apart from the app's warm archival reading/writing sheet (`#fbf9f5` / `#1e1e1d`, or the chosen `data-reader-theme`), so opening a text feels like a different room.
- **Role-based semantic tokens**: surfaces, ink, borders, action, and `--status-{ok,err,warn,info}` each with their `-ink`, consumed through the app's alias map (`src/style.css:31-52`). No undefined variables, no dark-mode collapses, and every fill is paired with its `-ink`.
- **Themeable worlds come from `ui-themes`**: themes (`earthy-forest`, `monograph`, `flowery`, `magic`) are selected by the shared `ThemeEngine` and listed from its manifest, never hardcoded.
- **Crisp editorial geometry**: the `ui-themes` radius scale (`--radius-sm/md/lg/pill`) plus the app's `3px 7px 7px 3px` spine-bound `2:3` book covers; pills reserved for botanical growth tags and filter chips.
- **Fixed UI scale + bookish reading voice**: a fixed `rem` scale in the shared `--font-ui` (`Cabin`) for Operate chrome paired with self-hosted `Literata` (`62–68ch` measure) for human thought.
- **Zero-data-loss Operate discipline**: complete 7-state components, `≥44×44px` touch targets, skeleton loaders, layered single-step `Escape`, and local-first draft preservation on every edit path.

---

## Colors

Readover's colour comes from the shared `ui-themes` theme (`earthy-forest` by default, `data-theme` × `data-mode`), with one deliberate app-owned shift on top: the Operate chrome and the reading/writing sheet are different rooms. Palette, day/night, and contrast floors are the library's; only the reader sheets and the cloth-bound cover tones are Readover's own.

### Primary
- **Action** (`--accent`, day `oklch(42.0% 0.095 148)`, night lighter; app alias `--action`): Primary buttons, links, progress fills, and selection indicators (`7.77:1` day / `8.66:1` night on surface).
- **Action Hover** (`--accent-hover`): Pressed/hover state for accent fills.
- **Action Ink** (`--accent-ink`, app alias `--action-ink`): The guaranteed-contrast foreground for accent fills (`7.66:1` day / `9.45:1` night). Never hardcode `#ffffff` on a fill; always use `--accent-ink`.
- **Action Soft** (`--accent-soft`): Soft tint for selected rows, active pills, and subtle badges.

### Secondary
- **Highlighter Marker** (`--highlight-bg`, app alias `--marker`): The one loud thing. Reserved for `.hl-quote .swipe`, `<mark>` prose highlights, the `.btn-mark` selection trigger, memory-line swatches, and toast undo. Paired with **Marker Ink** (`--status-warn-ink`, `--marker-ink`; `12.68:1` day on the marker).
- **Amber Star** (`--status-warn`, app alias `--star`): active favourite star fill (`[aria-pressed='true']`). Always paired with its star glyph, never standalone light-mode text.

### Tertiary (Botanical Lifecycle & Status)
Status comes from `ui-themes` as a **fill plus ink**, not a triplet: `--status-{ok,err,warn,info}` with `-ink` for text on the fill, and `-text` for status wording on a surface (never a background). Readover maps its botanical vocabulary onto `--status-ok` / `--status-warn` / `--status-err` and tints with `color-mix` (app aliases `--healthy`, `--thirsty`, `--wilting`, `--danger`; note these alias the `-text` foreground variants, so they are for text, not fills):
- **Healthy / Seed to Tree**: `--status-ok` (`oklch(47.0% 0.085 176)` day, `5.81:1` on canvas) with `--status-ok-ink` on the fill.
- **Thirsty**: `--status-warn` (`oklch(79.0% 0.135 82)` day) with `--status-warn-ink`.
- **Wilting / Pruned**: `--status-err` (`oklch(40.0% 0.140 28)` day, `8.80:1` on canvas) with `--status-err-ink`.
- **Danger (Error / Destructive)**: destructive buttons use `--status-err` as the fill with `--status-err-ink` as the text. Never a stray `#ffffff`.
- **Cloth-Bound Book Cover Fallbacks** (deterministic hash by title in `card.js` & `shelf.js`, paired with `#f5f3ea` cloth ink; app-owned): **Cover Pine** (`#2e5b4f`), **Cover Umber** (`#5a4632`), **Cover Indigo** (`#3b4a63`), **Cover Oxblood** (`#6b3b3b`), **Cover Olive** (`#4a5530`), **Cover Plum** (`#40384f`).

### Neutral (Two-Layer Surface System)
**Layer 1 — Operate Shell** (Feed, Shelf, Notes, Observatory, Settings) — the shared `ui-themes` surfaces:
- **Shell Ground** (`--bg-canvas`, app alias `--paper`; `oklch(96.0% 0.012 102)` day): root canvas and navigation chrome (`manifest.json` `theme-color`).
- **Surface** (`--bg-surface`, alias `--card`; `oklch(98.5% 0.008 102)` day): primary cards, inputs, drawers, popovers, and dialogs.
- **Sunken** (`--bg-sunken`; `oklch(92.0% 0.014 102)` day): segmented tracks, code blocks, hover fills on transparent controls, and meta wells.
- **Ink Ramp**: `--text-primary` (alias `--ink`; `15.66:1` day / `13.57:1` night on surface), `--text-secondary` (alias `--muted`; `9.11:1` / `10.85:1`), `--text-muted` (alias `--faint`; `6.49:1` / `8.85:1`).
- **Borders & Scrim**: `--border-subtle` (alias `--line`), `--border-strong` (control hover/active edges, `≥3:1`), and `--bg-scrim` (alias `--overlay`).

**Layer 2 — Read & Write Sheet** (Note Reader, Authoring Canvas, EPUB & PDF Viewers) — app-owned (`data-reader-theme`); each reader theme sets its own sheet, surface, ink, border and action colours on `.reader` so nested popovers, steppers, and docks inherit matching contrast (`Reader F12/F13`):
- **Paper (Default Light)** (sheet `#fbf9f5`, ink `#1c1917` [`16.63:1`], muted `#57524c` [`7.35:1`], border `#e2ded6`, selection `#fef08a`): warm cotton sheet that turns reading and drafting into a distinct contemplative room.
- **Sepia** (`#f4ecd8` sheet, `#ede3cc` chrome, `#433422` ink [`10.18:1`], `#695640` muted [`5.48:1`], `#7a4715` link [`6.51:1`], `#e6c888` marker; PDF filter `sepia(0.4) contrast(0.95) brightness(0.96)`).
- **Dark (Default Dark)** (`#1e1e1d` sheet, `#181716` chrome, `#242220` popover surface, `#e7e5e4` ink [`13.29:1`], `#a8a29e` muted, `#8dbfaa` link, `#3e4c3a` marker; PDF filter `invert(0.88) hue-rotate(180deg) contrast(0.92) brightness(0.95)`).
- **Night (OLED)** (`#000000` sheet, `#111111` popover surface, `#cccccc` ink [`13.08:1`], `#999999` muted [`6.63:1`], `#7ab38e` link [`8.67:1`], `#2a3328` marker; PDF filter `invert(1) hue-rotate(180deg) contrast(0.95)`).

### Token Schema & Legacy Migration Map
Readover draws every colour, radius, font and motion value from `ui-themes`, and exposes a short alias vocabulary in `src/style.css:31-52` so the app's older names keep working. The migration is complete when no rule uses an undefined variable:

| Short app name | App alias (`src/style.css`) | Canonical `ui-themes` token |
|---|---|---|
| `--paper` | `--paper` | `--bg-canvas` |
| `--card` | `--card` | `--bg-surface` |
| `--bg` wells | | `--bg-sunken` |
| `--ink`, `--text` | `--ink`, `--text` | `--text-primary` |
| `--muted` | `--muted` | `--text-secondary` |
| `--faint` | `--faint` | `--text-muted` |
| `--line` | `--line` | `--border-subtle` |
| `--border-strong` | | `--border-strong` |
| `--action` | `--action` | `--accent` |
| `--action-ink` | `--action-ink` | `--accent-ink` |
| `--marker` | `--marker` | `--highlight-bg` |
| `--marker-ink` | `--marker-ink` | `--status-warn-ink` |
| `--star` | `--star` | `--status-warn` |
| `--healthy`, `--thirsty`, `--wilting` | same | `--status-ok-text`, `--status-warn-text`, `--status-err-text` |
| `--danger` | `--danger` | `--status-err-text` |
| `--overlay` | `--overlay` | `--bg-scrim` |
| `--serif`, `--sans` | `--serif`, `--sans` | app Literata stack, `--font-ui` (`Cabin`) |

Reader themes (`[data-reader-theme="paper|sepia|dark|night"]`) are an app axis: they set their own surface, ink, border and action colours on `.reader` so nested popovers, steppers, and docks always inherit matching contrast (`Reader F12/F13`).

### Shared Theme System (`ui-themes` 2.1)
Themes are not app code: they are the shared `ui-themes` library vendored at `vendor/ui-themes` (version and commit recorded in `themes.lock.json`), synced from the sibling repo `../ui-themes`. The library owns the skin layer; Readover owns layout and component anatomy.
- **Selection**: `src/theme.js` wraps the shared `ThemeEngine`, the only switchboard. It writes `data-theme` and `data-mode` on `<html>`, owns the `ui-theme` / `ui-theme-night` / `ui-color-mode` keys, follows the device by default, and mirrors the choice into `readover.prefs`. Theme lists come from the manifest, never hardcoded.
- **Themes available**: `earthy-forest` (default, light+dark), `monograph` (light+dark), `flowery` (light+dark), `magic` (dark only). A new theme is an upstream change to `../ui-themes/themes/<id>/`, validated with `npm test` there, then re-vendored with `node scripts/sync.js <app-dir>`. Never edit `vendor/ui-themes` here.
- **Appearance controls**: `mountAppearance` renders the standard theme / mode / night-theme selects (`#visual-theme-select`, `#theme-select`, `#night-theme-select`) against the engine.
- **Offline**: `sw.js` precaches `theme-init.js`, `all.css`, `contract.css`, `core.css`, the manifest, the engine scripts, and each theme's `assets.tokens`; bump the shell cache version after each sync.
- **Runtime duties**: set `data-motion-profile="readover"` on `<body>`; never write a start-up script or `:root[data-mode]` overrides (dark mode belongs to the library, enforced by `test-156`).

### Browser Surfaces
`ui-themes/core.css` already binds links, `::selection`, and a WCAG 2.2 `:focus-visible` ring (`2px solid var(--focus-ring)`, `offset: 2px`) to the theme tokens, so the app does not redefine them. Where Readover adds browser-surface styling it uses the same tokens: `accent-color: var(--accent)`, `scrollbar-color: var(--border-strong) transparent`, `text-underline-offset: 0.18em`. Inside the reading sheet, `::selection` uses the reader theme's `--highlight-bg` / `--status-warn-ink`.

### Named Rules
**The Two-Layer Paper Rule.** Operate chrome always sits on the shared `--bg-canvas` / `--bg-surface`; entering a Note Reader, Book/PDF Viewer, or Authoring Canvas always steps onto the app's own reading sheet (`data-reader-theme` — warm archival paper by default, or the user's chosen theme). Never leak warm-paper hexes into Operate modals or leak shell ink into dark reader popovers.

**The One Loud Thing Rule.** Highlighter yellow (`--highlight-bg`) is the only high-chroma hue permitted in the interface. All primary actions use quiet Action (`--accent` / `--accent-ink`), and status pills use status tints (`color-mix` over `--status-ok` / `--status-warn` / `--status-err`) paired with their `-ink`. Never put `#ffffff` text on a green fill, and never use a `--status-*-text` token as a background.

---

## Typography

**Reading & Authored Content Font:** `'Literata', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif` (shared `--font-reading`, overridden by the app's `--serif`). Self-hosted variable WOFF2 (`vendor/literata-5.2.5`, weights `200–900`, normal + italic, preloaded, `font-display: swap`, zero CDN). Used exclusively for human thought: note titles, document headings, prose, blockquotes, highlights, and book covers.

**Operate Chrome Font:** `'Cabin', 'Avenir Next', system-ui, -apple-system, sans-serif` (shared `--font-ui`). Used for every button, tab, input, breadcrumb, list metadata row, badge, and telemetry label.

**Code & Path Font:** `ui-monospace, SFMono-Regular, Menlo, monospace` (`--font-mono`). Used strictly for code blocks, inline code, file/folder paths, wikilink disambiguation paths, and diagnostic details—never as decorative technical styling.

### Hierarchy
Readover uses a **fixed `rem` scale** (~`1.15–1.2` step ratio) instead of ad-hoc `clamp()` headings on product UI, ensuring predictable hierarchy across compact and expanded breakpoints:
- **Document Title (`title-document`)** (`600`, `2rem` / `32px`, `1.18` line-height, `-0.02em` tracking, `text-wrap: balance`): Active note title in Note Reader and `#writer-title` in Authoring Canvas (`1.75rem` on `<640px` compact viewports via structural breakpoint, not fluid scaling).
- **Highlight Quote (`quote-display` / `quote-long`)** (`450`, `1.75rem` / `1.4` for short quotes; `1.375rem` / `1.5` for long quotes, `-0.015em` tracking, `text-wrap: pretty`): Highlight cards in Feed.
- **View Title (`title-view`)** (`600`, `1.5rem` / `24px`, `1.2` line-height, `-0.015em` tracking): Feed card titles, Shelf / Notes / Observatory / Settings primary view `<h1>` headings.
- **Section & Sheet Title (`title-section`)** (`600`, `1.25rem` / `20px`, `1.25` line-height, `-0.01em` tracking): Shelf section headings, dialog `<h2>` titles, and Observatory/Settings section headers.
- **Brand Wordmark (`title-brand`)** (`600`, `1.125rem` / `18px`, `1.2` line-height, `-0.01em` tracking): `Readover` serif wordmark.
- **Reading Prose (`prose-body` / `writer-body`)** (`400`, `1.125rem` / `1.65` in Feed & Reader; `1.0625rem` / `1.7` in Authoring Canvas): Long-form user prose. Internal Markdown headings scale clearly (`h1: 1.45em`, `h2: 1.25em`, `h3/h4: 1.05em`, weight `600`, more vertical margin above [`1.6em`] than below [`0.5em`]).
- **UI Body (`ui-base`)** (`400`, `1rem` / `16px`, `1.5` line-height): Form inputs (prevents iOS focus-zoom), action menu rows, setup copy, and empty-state guidance.
- **UI Control & Secondary (`ui-control` / `ui-sm`)** (`600` for controls / `500` for metadata, `0.875rem` / `14px`, `1.25`–`1.4` line-height): Buttons, tabs, labels, growth pills, breadcrumbs, hints, and toasts.
- **UI Compact (`ui-xs`)** (`500`, `0.75rem` / `12px`, `1.35` line-height): Bottom navigation labels, timestamps, and secondary counts.
- **Tabular Numerals (`ui-tabular`)** (`font-variant-numeric: tabular-nums`): Mandatory on all counts, reading percentages, file sizes, queue counters (`3 / 42`), and Observatory figures.

### Named Rules
**The Zero-Kicker Rule.** Never place an uppercase kicker or eyebrow label above a heading (deleting legacy `.citation-card-label`, `.staging-banner-provenance`, `.appearance-label`, `.stat-label`, and `.pick-heading` kickers). Let the heading, section spacing, or a plain sentence-case label carry the hierarchy on its own.

**The Two-Voice Measure Rule.** Set every reading and writing column between `62ch` (Feed card) and `68ch` (Note Reader, EPUB, Authoring Canvas) in `--font-reading` with `hanging-punctuation: allow-end last`, `widows: 2`, and `overflow-wrap: anywhere`. Keep Operate UI strictly in `--font-ui` on the fixed 7-step `rem` scale.

---

## Layout

Readover uses a **structural Operate shell** with **three clean breakpoints** (retiring the 11 ad-hoc legacy media queries), strict landmark hygiene, and non-colliding viewport slots.

### Structural Breakpoints
| Tier | Width | Structural Adaptation |
|---|---|---|
| **Compact** | `< 640px` | Single-column flow; top bar + fixed bottom navigation (`56px + safe-area-inset-bottom`); 2-column Shelf grid; stacked `.field-pair` / `.field-trio` forms; stacked Observatory list/book rows; bottom-anchored Research Drawer (`54dvh`); full-bleed (`100dvh`) confirmation/picker sheets for virtual-keyboard stability. |
| **Medium** | `640px – 1023px` | Centered `560px` dialogs with `12px` radius; auto-fill `148px+` Shelf cover grid; 2-column paired form fields; full horizontal inline action bars on Feed cards; `440px` slide-over drawers for Observatory and Settings. |
| **Expanded** | `≥ 1024px` | Full workstation layout: centered `62ch` Feed / `68ch` Reader & Writer columns; docked `420px` right-hand Research Drawer beside the Authoring Canvas; wide `880px` workspace view or persistent side-drawer for Observatory and Settings; optional desktop Window Controls Overlay (`display-mode: window-controls-overlay`) binding `.topbar` to `env(titlebar-area-*)`. |

Additional capability queries: `@media (prefers-reduced-motion: reduce)` (disables animations and smooth scroll), `@media (pointer: coarse)` (hides desktop keyboard-shortcut cheat sheet), and `@media print` (strips all chrome, renders `#111111` on `#ffffff` at `11pt / 1.65`, `break-inside: avoid` on citations, and appends external link URLs).

### Surface & Navigation Architecture (Target State)
- **Single `<main>` Landmark, Active `<h1>`, & View Focus**: Wrap `#feed`, `#shelf`, and `#notes` inside one persistent `<main>` element, with each active view owning a single visible or `.sr` `<h1>` (`Feed F12`, `Shelf F11`, `Notes F15`). Switching views transfers focus to the active view landmark (`Shelf F13`) and routes `/` to that view's search/filter (`Notes F3`, `Shelf F10`).
- **Context-Pure Top Bar (`.topbar`, `52px + env(safe-area-inset-top)`)**: Solid `--bg-canvas` background with a crisp `1px solid var(--border-subtle)` bottom rule (zero decorative blur). Shows only controls belonging to the active surface:
  - *Feed*: `Readover` wordmark (tap scrolls smoothly to top; never wipes queue—`Feed F1`), `#sync-dot` (peripheral sync state), `#scope-btn` filter pill, explicit **Shuffle** button, **New note**, and **Settings**.
  - *Shelf*: Hides `#scope-btn` and Notes `#search-btn`; places lightweight Shelf filter/sort (`/` shortcut, `Shelf F4/F10`), **Add book**, and **Observatory** cleanly in one wrappable view header (hiding redundant header triggers when the Shelf is empty—`Shelf F7`).
  - *Notes*: Hides Feed's `#scope-btn` and modal `#search-btn` so Notes never stacks 3 competing toolbars above the first note (`Notes F3`); `/` focuses Notes' inline search directly, and `.notes-bar` wraps cleanly at `390px` without overflowing `.folder-name` (`Notes F18`).
- **Feed Surface (Replaces Reels-Style Rail)**: Keeps Readover's finite-session pacing (break prompts, daily end-of-session card, subtle `3 / 42` queue counter) and centered `62ch` card focus, but **replaces the floating right-hand icon-only `.rail` with a clean, labeled inline card action bar** anchored cleanly beneath each card (`Favourite`, `Add thought` / `Turn into insight`, `Hide`, `More`). Cards use native `<button>` title triggers so keyboard and screen-reader users can open every short or long note (`Feed F5/F6/F7/F9`).
- **Settings & Knowledge Observatory (Promoted Out of Modals)**: Because both are multi-tab workbenches (not brief interruptions), they render as **dedicated full views (on Compact) or wide side-drawers / workspaces (on Medium & Expanded)** rather than `<dialog>` modals. `<dialog>` modals are reserved strictly for confirmations (`confirmSheet()`), quick pickers (Graft / Scope), and short single-step forms (`askNote`, Edit Library).
- **Non-Colliding Viewport Slots**: Every fixed overlay owns one exclusive slot—never piling five bars onto `bottom: 20px; left: 50%`:
  - *Top slot*: `.topbar` (app views) or transient `.reader-bar` (readers, with `inert` when hidden—`Reader F9`) + optional inline `.staging-banner` directly beneath it.
  - *Bottom-center slot (mutually exclusive)*: `.tabbar` (app views only; hidden in Readers/Writer) OR `.reader-dock` (Note Reader default) OR `.selection-bar` (active text selection; hides `.reader-dock`).
  - *Bottom-inline / corner slot*: `.toast` docks cleanly above `.tabbar` (or bottom-right at `≥1024px`), while `.sw-update-banner` renders as an inline top-bar notice or non-overlapping top pill—never covering the action dock or selection bar.

### Spacing & Safe-Area Invariants
- **Spacing Rhythm**: Strict `4px` base cadence (`4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48px`). Always give headings more space above than below (e.g., `24px` top / `8px` bottom for section headings).
- **Safe-Area Contract**: Apply `env(safe-area-inset-top)` ONLY to top-anchored headers; apply `max(8px, env(safe-area-inset-bottom, 8px))` ONLY to bottom-anchored bars. Never put `padding-top: env(safe-area-inset-top)` on bottom docks or toolbars (`Notes F5`, `Reader F6`, `Writer F8`).
- **Touch Target Floor**: Every interactive element—buttons, tabs, icon triggers, shelf overflow triggers, breadcrumbs, carousel arrows, popover controls, and chips—enforces `min-width: 44px; min-height: 44px` (`--touch-min`).

### Named Rules
**The Modal Earning Rule.** Never reach for `<dialog>` when an inline disclosure, dedicated view, or side drawer serves the workflow better. A modal is earned only when the user must make a protected choice (destructive confirmation, unsaved-draft decision, targeted note/source picker).

**The Single-Context Chrome Rule.** Each view shows only its own controls and navigation. Never leave Feed controls visible on Shelf or Notes, never stack more than two horizontal bars above primary content, and always hide global navigation when entering a Reading or Writing sheet.

---

## Elevation & Depth

Readover is **tonally layered first and physically lifted only for real objects and transient overlays**. Static Operate UI (top bars, bottom tabs, cards, form sections, lists) carries **zero shadows and zero glass blur**—hierarchy comes from stepping between `--bg-canvas`, `--bg-surface`, and `--bg-sunken` separated by `1px solid var(--border-subtle)`. Soft offset shadows are reserved exclusively for tactile `2:3` book covers, floating action/selection bars, popovers, side drawers, and modal dialogs.

### Shadow Vocabulary
| Level | CSS `box-shadow` Value | Usage |
|---|---|---|
| **Level 0 — Tonal Flat** | `none` (`1px solid var(--border-subtle)`) | Topbar, tabbar, Feed cards, Notes rows, Settings sections, Observatory sections, citation callouts, buttons, inputs. |
| **Level 1 — Object Lift (Book)** | `0 10px 24px -10px rgba(20, 24, 22, 0.32), 0 2px 6px -2px rgba(20, 24, 22, 0.14)` | `2:3` book covers (`.cover`, `.shelf-cover`) resting on the desk. |
| **Level 2 — Floating Bar / Popover** | `0 8px 24px -4px rgba(20, 24, 22, 0.16), 0 2px 6px -1px rgba(20, 24, 22, 0.08)` | `.reader-dock`, `.selection-bar`, `.appearance-popover`, `.wiki-autocomplete-menu`, `.toast`. |
| **Level 3 — Drawer & Modal Sheet** | `-8px 0 32px rgba(20, 24, 22, 0.14)` (side drawer) / `0 16px 40px -8px rgba(20, 24, 22, 0.24)` (centered dialog) | `#research-drawer`, Settings/Observatory desktop drawers, confirmation/picker `<dialog>` sheets. |

Explicit depth bans:
- **Zero decorative `backdrop-filter: blur()`** on static chrome (`.topbar`, `.tabbar`, `.writer-header`, `.staging-banner`, book cover badges). Allow translucent blur ONLY where a compact floating pill (`.reader-dock`, `.selection-bar`) hovers directly over scrolling prose.
- **Zero-offset colored halos are banned** (`box-shadow: 0 0 14px ...` removed from `.grow.healthy`, `.seed-label::before`, and `.sw-update-dot`). Use crisp borders or filled status dots instead.

### Stacking Context (`z-index`) & Layered Dismissal
Every overlay registers on one shared history stack (`pushOverlay()` in `src/ui/overlay.js`) with background inerting, `canClose()` dirty-draft checks, and opener focus restoration:
- `10`: Sticky section headers inside scroll containers (`.notes-top`, `.sheet-head`).
- `20`: Persistent/transient chrome bars (`.topbar`, `.reader-bar`, `.writer-header`, `.writer-accessory-bar`).
- `40`: Fixed bottom navigation (`.tabbar`) and side drawers (`#research-drawer`, desktop Settings/Observatory drawers—always `inert` when closed).
- `50`: Full-screen Read & Write sheets (`.reader`, `#writer-canvas`).
- `60`: Floating Note Reader action bar (`.reader-dock`).
- `70`: Active text `.selection-bar` (mutually exclusive with `.reader-dock`).
- `80`: Popovers (`.appearance-popover`, `.wiki-autocomplete-menu`).
- `Top Layer (<dialog>)`: Confirmation and picker modals (`showModal()`).
- `100`: Non-blocking `.toast` notifications (never inerted).

### Motion Grammar
- **Fast state transitions (`150–200ms`)**: Color, border, background, and press feedback (`scale(0.98)`), declaring explicit properties—never `transition: all`.
- **Structural reveals (`200–240ms`, `cubic-bezier(0.16, 1, 0.3, 1)`)**: Drawers, popovers, transient `.reader-bar`, and sheet entrances.
- **One authored reading moment**: Jump-to-passage highlight flash (`1.8s ease-out` fading from `--marker` tint) and subtle favourite star scale (`0.25s ease`). No page-load choreography, no idle pulsing, and full `prefers-reduced-motion: reduce` compliance.

### Named Rules
**The Layered Escape Rule.** A single `Escape` press dismisses exactly **one** active layer in strict inner-to-outer order: `[[` autocomplete → `Aa` popover or `#research-drawer` → active `<dialog>` → single reader/writer layer (invoking `canClose()` when dirty). Never call `closeAll()` on single `Escape` (`Reader F2`, `Writer F1/F13`); reserve `Shift+Escape` or hold-Back (`>300ms`) for unwinding deep note chains.

**The Physical Lift Rule.** If an element does not physically float over scrolling content or represent a physical book object, it gets `box-shadow: none` and `backdrop-filter: none`.

---

## Shapes

Readover uses the shared `ui-themes` radius scale plus one signature book spine. The token values are the library's (`--radius-sm` `0.5rem`/8px, `--radius-md` `0.875rem`/14px, `--radius-lg` `1.375rem`/22px, `--radius-pill` `9999px`); the app decides which control takes which.

### Corner Radius System
- **`--radius-sm` (8px)**: micro elements—progress rails, inline `<code>`, format/folder micro-tags, and image frames.
- **`--radius-md` (14px)**: controls—buttons, text inputs/selects/search bars, segmented tab items, action rows, toasts, and autocomplete menus. Some controls ship as pills (`--radius-pill`) instead (`.btn`, `.scope-chip`, growth tags); converge the remaining literal radii onto the scale.
- **`--radius-lg` (22px)**: content containers—cards, citation callouts, floating action/selection bars, popovers, drawers, and centered dialogs.
- **`--radius-pill` (`9999px`)**: botanical growth pills (`.grow`), filter/tag pills (`.scope-chip`, `.type-check`, `.tag-chip`), and the app's primary/quiet buttons.
- **`3px 7px 7px 3px` (app `--radius-spine`)**: signature trade-book silhouette on all `2:3` book covers (tight bound spine left, soft fore-edge right).
- **`50%` (app `--radius-circle`)**: status dots (`#sync-dot`, health legend dots) and reader theme color swatches (`28×28px`).

### Control Feel
Button and control character are app-owned. Prefer the shared scale and the shared tokens (`--border-width`, `--font-ui`), keep intra-app shape consistency (a control must not change shape from screen to screen), and hold the hard invariants: `min-width: 44px; min-height: 44px`, full 7-state coverage, a visible `2px` `:focus-visible` ring, the fixed `rem` UI type scale, and `≥4.5:1` contrast. A theme supplies colour, mode, radii and motion; it never changes layout or control anatomy.

### Borders, Dividers & Iconography
- **Full Borders Over Accent Bars**: Use `1px solid var(--border-subtle)` (or a `color-mix` status tint for callouts) around all four sides of rounded boxes. **Never draw a thick colored bar down one side of a rounded card** (retiring `.observatory-diagnosis-card { border-left: 4px solid ... }`). Plain unrounded prose `<blockquote>` elements retain a crisp `3px solid var(--marker)` left rule.
- **Hairline Sections Over Nested Cards**: Inside Settings and Observatory, separate groups with `1px solid var(--border-subtle)` dividers and generous vertical spacing (`24px`–`32px`) instead of boxing cards inside cards.
- **Unified SVG Icon System**: All UI icons come from the single `24×24` SVG sprite (`stroke: currentColor`, `stroke-width: 1.75`, `stroke-linecap: round`, `stroke-linejoin: round`, `fill: none`, `aspect-ratio: 1 / 1`) at `20px` (standard) or `16px` (inline/compact). Botanical lifecycle glyphs (`seed`, `sprout`, `sapling`, `tree`, `pruned`, `drop`, `graft`, `cultivate`) live on a `16×16` grid. **Zero Unicode characters or emoji standing in for icons** (replace `☁`, `▶`, `📋`, `···`, `✕`, `↔`, `“`, `#` with real SVG glyphs). Every decorative SVG carries `aria-hidden="true"`.

---

## Components

Every interactive component in Readover must implement **all seven states** (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`), obey the `44×44px` minimum hit target, and use native semantic HTML.

### 1. Buttons
*One consistent button shape across every screen—if Save looks different in two places, one is wrong.*
- **Variants**:
  - **Primary (`.btn-primary`)**: `--accent` fill, `--accent-ink` text, `padding: 10px 16px`, `min-height: 44px`, `ui-control` (`0.875rem / 600`). Used for the single primary action per view (Writer **Save**, Staging **Save to library**). Text on the fill is always `--accent-ink`, never `#ffffff`.
  - **Secondary (`.btn`)**: `--bg-surface` fill, `1px solid var(--border-subtle)`, `--text-primary` text. Hover shifts border to `--border-strong` and fill to `--bg-sunken`.
  - **Quiet (`.btn-quiet`)**: Transparent fill/border, `--text-secondary` text. Hover shifts to `--text-primary` on `--bg-sunken`.
  - **Danger (`.btn-danger`)**: `--status-err` fill with `--status-err-ink` text. Used exclusively inside explicit confirmation dialogs; never `#ffffff` on the fill.
  - **Icon Button (`.icon-btn`)**: `44×44px`, transparent fill → `--bg-sunken` on hover, explicit `aria-label`.
- **Complete States**: Hover (`--accent-hover` or `--bg-sunken`), `:focus-visible` (`2px solid var(--focus-ring)` with `2px` offset), Active (`scale(0.98)`), Disabled (`opacity: 0.48; cursor: not-allowed`—never `cursor: progress`), Loading (`aria-busy="true"` + inline label change like `Saving…`, disabling re-entry), Error (inline `role="alert"` message beside the trigger). Every non-submit `<button>` declares `type="button"`.

### 2. Navigation, Tabs & Scoped Filters
*Standard platform navigation with complete keyboard semantics and zero cross-view bleed.*
- **Top Bar & Bottom Nav**: Solid `--bg-canvas` + `1px solid var(--border-subtle)`. Bottom nav (`Feed`, `Shelf`, `Notes`) uses `44px+` targets, `ui-xs` (`12px`) labels, `20px` SVG icons (`aria-hidden="true"`), `--text-muted` inactive → `--ink` + `--action` active indicator on `[aria-current='page']`.
- **Segmented Controls & Tablists (`.tabs`, `.seg`)**: Recessed `--bg-sunken` track (`8px` radius, `4px` padding) with `--bg-surface` active tab (`8px` radius, `min-height: 44px`, `--ink` `600`, `1px solid var(--border-subtle)`). Must implement full WAI-ARIA Tabs (`<div role="tablist">`, `role="tab"`, `aria-selected`, `aria-controls`, roving `tabindex`, `ArrowLeft`/`ArrowRight`/`Home`/`End`, paired `role="tabpanel"` without `aria-live` on the whole panel). On `<640px`, labels stay concise (`Sources`, `Garden`, `Reading`, `App`) or show an explicit edge fade cue (`Settings F13`, `Observatory F8`).
- **Filter & Scope Pills (`.filter-pill`, `.type-check`, `.tag-chip`)**: `999px` pill, `min-height: 44px`, `--bg-surface` + `1px solid var(--border-subtle)`. Checked/active state fills `--accent-soft` with `--action` border and `--ink` text (or inverted `--ink`/`--bg-surface` in multi-select checklists). Scope/filter panels tuck secondary dimensions (`Library`, `Folder`, `Growth`, `Types`) inside a collapsible `<details>` (auto-open when any is active) and always include a one-tap **Reset** control (`Feed F4`, `Notes F9`).

### 3. Feed Cards, Notes Index & Inline Action Bar
*Calm, readable editorial cards without Reels-style ambiguity, paired with a clean keyboard-safe Notes list.*
- **Feed Card Structure**: Centered `62ch` column (`padding: 24px 20px`) holding:
  1. Optional botanical `.grow` pill + memory line (`14×4px` `--marker` bar + *"From 3 years ago"*).
  2. Breadcrumb path (`ui-sm`, `--text-secondary`).
  3. Native clickable heading: `<h2><button type="button" class="card-title-btn">…</button></h2>` (`title-view` Literata, `44px` minimum height, crisp `:focus-visible`, plus a subtle `Open note` cue on unclipped short notes—`Feed F5/F9`).
  4. Content body: clipped `.prose` with fade + `44px` `Read more` button; horizontal `.slides` with `44×44px` SVG arrows (`Feed F13`); `.hl-quote` with `.swipe` yellow marker highlight; `2:3` book card with semantic `<progress>` (`Feed F14`); or Connection/Hub backlinks.
  5. **Labeled Inline Action Bar** (replaces icon-only `.rail`): Horizontal hairline-separated strip beneath the card with clear `44px`-tall `8px` buttons: **Favourite** (star icon), **Add thought** (on notes, persisting in-progress thought drafts in `sessionStorage` with dirty-dismiss guard—`Feed F3`) / **Turn into insight** (on export seeds, resolving overloaded *Water* verb—`Feed F7`), **Hide**, and **More** (SVG ellipsis). Book cards omit duplicate `Open` buttons (`Feed F5`).
- **Feed Pacing, Sync, Shortcuts & Errors**: Preserves all active filters (`growth`, `types`, `folder`, `scope`) across background sync (`Feed F2`), shows a discreet `tabular-nums` queue counter (`3 / 42`), and announces filter/shuffle results via `aria-live="polite"` (`Feed F6/F12`). Uses skeleton lines during hydration (never centered spinners) and isolates load errors into an inline retry card with plain-language copy (`Try again`). Global single-key shortcuts (`S`, `W`, `X`, `R`, `N`, `/`, `O`, `E`, `←/→`, `?` shortcut overlay) ignore focused buttons/links (`Feed F8/F11`) and stay documented in Settings.
- **Notes Index & Multi-Select**: Single search bar + wrappable filter/sort bar (deduplicating `.notes-bar-actions` and `Observatory` triggers—`Notes F4/F19`). Multi-select rows use `<label class="note-row selecting">` wrapping `<input type="checkbox">` (never nesting checkboxes inside `<button>`—`Notes F7`), announce selection count (`bulkCount`) and search result counts via `aria-live="polite"` (`Notes F17`), and provide bulk **Move**, **Export**, and **Prune/Archive** actions (`Notes F12`).

### 4. Botanical Growth Pill & Tend Panel
*Readover's unified botanical signature—four stages, zero note kinds.*
- **Taxonomy (`ADR 0016` & `Writer F11`)**: Strictly `Seed → Sprout → Sapling → Tree`, plus `Done` (`status: done`, resting) and `Pruned` (archived). No other stage labels (`Budding`, `Evergreen`) or visible note kinds (`capture`, `literature`, `atomic`) exist anywhere in the UI.
- **Growth Pill (`.grow`)**: `999px` pill (`padding: 4px 10px 4px 8px`, `min-height: 32px` inline / `44px` hit expansion), tinted with a status tint (`color-mix` over `--status-ok` / `--status-warn` / `--status-err`, or neutral `--bg-surface`/`--border-subtle` when `Done`/`Pruned`), zero glow. Leading `16×16` botanical glyph + bold stage name + `tabular-nums` age (`3d`, `5w`, `14mo`). Clicking opens a compact popover/sheet showing the stage ladder with 1-line plain-English stage/health explanations (`Feed F7`), thought/graft counts, status toggle (`In progress` / `Done`), canonical URL, and **Prune** / **Replant**.

### 5. Book Covers & Shelf Grid
*Tactile `2:3` trade-paperback objects with clean metadata, drag-and-drop ingestion, and non-destructive storage controls.*
- **Book Card**: `2:3` `.shelf-cover` (`--radius-spine: 3px 7px 7px 3px`, Level 1 book shadow, subtle hover lift + crisp `:focus-visible` outline [`Shelf F9`], `aria-hidden="true"` so cover titles aren't read twice [`Shelf F12`]), paired with a structured metadata footer: 2-line clamped Literata title, 1-line author (`--text-secondary`), `4px` semantic `<progress>` bar (`--action`), and a `44×44px` SVG overflow trigger (`More options`, carrying `data-key` for focus restoration and `aria-haspopup="menu"` on menu triggers—`Shelf F3/F13`) positioned cleanly in the metadata row rather than crowding `30×30px` over the cover. Cloud-only status uses a plain SVG cloud icon + text label in the metadata row (never a `☁` emoji overlay) and shows a clear loading state while fetching remote book binaries (`Shelf F5`).
- **Ingestion, Book Details & Deletion**: `#shelf` accepts drag-and-drop EPUB/PDF ingestion with a non-overwriting inline progress & error summary for multi-file batches (`Shelf F5`). Book Details renders computed author, theme-aware status triplet badges (`EPUB`, `tabular-nums` size, single cache-state badge—no duplicate rows), an explicit **Open book** primary button, plain-language copy (*"Add an EPUB or PDF from this device"* instead of *"Ingest"*), and a **Re-upload / Replace** recovery action for 0-byte files (`Shelf F8`). Deleting a book opens `confirmSheet({ danger: true })` explicitly reassuring *"Your notes and highlights from this book will not be deleted"* and defers purge with a 10-second Undo toast (`Shelf F1`). Always revoke `URL.createObjectURL()` cover blobs on cleanup (`Shelf F6`).

### 6. Readers, Floating Action Bar, Selection Bar & Appearance Popover
*Warm archival reading rooms (app reader sheets via `data-reader-theme`) with unified highlighting, full highlight management, and zero contrast traps.*
- **Reader Bar**: `52px + safe-area-inset-top`, solid sheet-matched chrome + `1px solid var(--border-subtle)`. Visible while a book/PDF loads, then auto-hides after first page render (with a one-time `"Tap center to show or hide controls"` hint—`Reader F1`) and sets `readerBar.inert = true` while hidden (`Reader F9`). Houses Back (tap = pop 1 layer; hold = unwind to root; passes `opener` to `pushOverlay()` in EPUB/PDF viewers), title, `aria-live="polite"` progress status, TOC (for both EPUB and PDF outlines + PDF page-jump—`Reader F7`; TOC depth uses CSS classes/data-attributes rather than inline `style="padding-left:..."`, `Reader F17`), Favourite star (`aria-label="Favourite"`), and one `Aa` Appearance button (`aria-expanded`, removing redundant `A−`/`A+` bar buttons and extending `Aa` to Note Reader for cross-reader parity—`Reader F3/F16`).
- **Floating Note Action Bar (`.reader-dock`)**: Compact `12px`-rounded Level 2 floating bar (`bottom: max(16px, env(safe-area-inset-bottom))`, `padding: 6px 8px`, translucent `--bg-surface` at `94%` + `blur(12px)`). Houses `44px`-tall `8px` buttons: **Water** (`--status-ok-text` / `--action`), **Graft** (never duplicated in the overflow menu—`Reader F10`), and **Edit** (opening `#writer-canvas` rather than a dead secondary inline editor—`Writer F11`)—keyed by class/`data-action` (never duplicate IDs across stacked readers—`Reader F15`).
- **Unified Selection Bar & Highlight Management**: One shared `createSelectionBar()` across Note, EPUB, and PDF readers (`Reader F4`), `role="toolbar"`, `aria-label="Selection actions"`, inverted `--ink` / `--bg-canvas` `12px` bar with `8px` `.btn-mark` (`--marker` / `--marker-ink`, `44px`), **Add a note** (`askNote` dialog with `aria-labelledby` and `Ctrl/⌘+Enter` save—`Reader F16`, `Writer F18`), and `44×44px` SVG Close button. Mutually exclusive with `.reader-dock`; snapshots selection before clearing ranges. EPUB and PDF viewers MUST allow listing, editing, and deleting existing highlights (never one-way highlighting—`Reader F5`).
- **Appearance Popover (`.appearance-popover`)**: `300px` Level 2 dialog (`12px` radius, `16px` padding, inherits local reader theme tokens so Dark/Night stay ≥`6.6:1`—`Reader F12`). Contains 4 circular `28px` theme swatches (`Paper`, `Sepia`, `Dark`, `Night` in `44px` radio buttons), Typeface / Line Spacing or PDF Fit `8px` segmented controls (`44px`), and `A−` / `tabular-nums` `%` / `A+` steppers (`44px`). Focuses the active swatch on open and closes exclusively via `popover.dismiss()` to detach `window` listeners and restore focus to `Aa` (`Reader F9/F14`).
- **Reader Errors & Bounded Citation Callout (`.citation-card`)**: `.reader-error` always pairs plain-language diagnostics with **Try again** and **Back to Shelf** buttons (`Reader F8`). `.citation-card` uses `12px` radius, `--bg-surface`, full `1px solid var(--border-subtle)` (no kicker above the quote), italic Literata quote, source title + author footer, and a `44px`-tall `--accent-soft` jump link (`Open source →`).

### 7. Authoring Canvas, Research Drawer & `[[` Autocomplete
*A distraction-free `68ch` writing sheet on the app's warm paper (`--paper`) framed cleanly by the reader theme, with ironclad local-first draft safety.*
- **Frame vs. Column Contract (`mode-read.md`)**: `#writer-canvas` separates into two physically distinct zones so worlds can carry atmosphere and optional artwork without ever degrading legibility:
  - **The Writing Sheet (`.writer-sheet` / `.writer-measure`, `68ch` max-width)**: Strictly protected calm surface (`--paper`; warm archival `#fbf9f5` light / `#1e1e1d` dark—`Writer F14`). Solid uniform ground, `10:1–16:1` ink contrast, zero background photography, zero busy noise textures, and zero animation behind `#writer-title` or `#writer-body`.
  - **The Outer Frame (`.writer-frame`, visible on Medium/Expanded `≥768px`)**: App-owned atmosphere around the sheet (an optional non-interactive `<div class="writer-frame-art" aria-hidden="true">`). Prefers token-tinted inline/self-hosted **SVG line art** (`2–8 KB`, crisp on Retina, auto-adapting to day/night via `currentColor` at `8–18%` opacity) such as botanical herbarium plates or margin colophons; optional raster vignettes must be self-hosted alpha-matted **WebP** (`≤80 KB`, separate night asset—never inverted or geometrically clipped). Collapses completely on Compact (`<640px`), auto-hides under `@media (prefers-contrast: more)` and `@media (forced-colors: active)`, and respects a user *"Plain writing frame"* setting.
- **Header & Inputs**: Solid `--bg-surface` header containing Back, single `44px` non-clipping destination breadcrumb switcher (with chevron, consolidating duplicate Folder triggers and surfacing current status/tags—`Writer F7/F12`), `aria-live="polite"` `#writer-status` (*"Draft saved"* / *"Unsaved changes"*), and unified `.btn-primary` **Save** button (`44px`, `--radius-md`, `isSaving` re-entrancy lock, `title="Save note (Ctrl+Enter)"`—`Notes F11`, `Writer F2/F15`). Borderless `#writer-title` (`2rem` Literata) and `#writer-body` (`1.0625rem / 1.7` Literata, sized without per-keystroke layout thrash—`Writer F12`) carry explicit `aria-label`s (alongside `newFolderInput`) and subtle bottom-border focus indication instead of bare `outline: none` (`Notes F10`, `Writer F16/F17`). Remove dead hidden legacy buttons (`#compose-paste`, `#compose-include-citation`, `.compose-submit-bar`) and inline styles (`Writer F17`).
- **Draft, Undo, Errors & Conflict Safety**: Autosaves debounced drafts to IndexedDB for **both new notes and existing-note edits** (flushed on `visibilitychange`/`pagehide`), clears draft on confirmed discard (never discarding without confirmation—`Reader F11`), routes Back/`Escape`/`popstate`/`closeAll()` through `canClose()`, checks `openBaseSha` against background sync (`Writer F1/F3/F6`), preserves browser native `Ctrl+Z` undo on programmatic insertions (`Writer F5`), surfaces plain-language user feedback with retry/local-fallback guidance on save or image-attachment failures (never silent `console.error` or raw `err.message`—`Notes F6`, `Writer F9`), and restores `.reader-dock` when cancelling an edit from Note Reader (`Writer F4`).
- **Accessory Bar & Research Drawer**: Solid `--bg-surface` sticky bottom strip (`padding: 8px 16px max(8px, env(safe-area-inset-bottom, 8px))`—no `safe-area-inset-top` bug, `Writer F8`) with `44px` `--radius-md` buttons (`Cite` with `aria-expanded`, `Graft` / `Link note` [replacing opaque `[[ ]]`, `Reader F10`], `Image`, `Tag`, optional Markdown preview toggle using real SVG icons). `#research-drawer` (`54dvh` bottom drawer on `<1024px`, `420px` side panel on `≥1024px`) carries `inert` when closed (`Writer F13`) and renders non-nested `.insight-picker-card` items (`Notes F7`) with `--accent-soft` intent badges (`Direct peer`, `Bridge via [[…]]`).
- **Inline `[[` Autocomplete**: `8px`-rounded Level 2 listbox positioned near the active caret/viewport (never off-screen at the bottom of long notes—`Writer F12`), `44px` rows with `--font-mono` disambiguation paths, and full combobox ARIA (`role="listbox"`, `aria-activedescendant`).

### 8. Knowledge Observatory & Settings Workbenches
*Actionable botanical care and calm storage configuration—flattened out of modals and stripped of developer scaffolding.*
- **Knowledge Observatory**: Renders as a full view (Compact) or wide side workspace (Medium/Expanded) rather than a cramped `<dialog>`. Uses hairline-divided sections with real heading elements (never `<b>` headings, no hero-metric SaaS grids or nested cards, no inline `style="width:...%"` attributes, `aria-hidden="true"` on decorative bars/`↔`, `Observatory F13`), preserves `id="observatory-title"` on error-state `<h2>` (`Observatory F2`), exposes an in-header **Refresh** button (`Observatory F3`), revokes cover object URLs and resets scroll position to `0` on tab switch (`Observatory F6`), and uses plain botanical language (*Garden Vitality*, *Unlinked Notes*, *Cross-Folder Bridges*, *Most-Cited Books* instead of *Network Density* / *Downstream Citation Yield*—`Observatory F5`):
  - **Garden Vitality Summary**: Full-bordered status-tinted summary (using `--status-*-bg`/`--status-*-border` + leading botanical glyph—never a 4px left stripe—with neutral `.status-resting` styling when the garden is empty/resting, `Observatory F11`), proportional `10px` stacked health bar, `tabular-nums` legend, consistent `Total Grafts` stat without duplicated `Links / Note` (`Observatory F9`), clickable/expandable maturity summaries, and a direct `"Tend N thirsty notes"` CTA (`Observatory F4`).
  - **Actionable Orphan, Bridge & Domain Rows**: Native `<button type="button">` rows (`Observatory F1`) supporting in-panel **Graft** without closing Observatory so users can batch-tend (`Observatory F3`), consistent interactivity in Domain Landscape without redundant `Open`/`Read Book` buttons (`Observatory F10`), and `"Showing 8 of 47"` + `"Show all"` progressive disclosure (`Observatory F7`).
- **Settings**: Clean 4-tab view/drawer (`Sources`, `Garden`, `Reading`, `App`) with valid semantic `<section>` boundaries (`Settings F4`) and auto-expanding provider `<details>` whenever first-run `showForm()` focuses an inner field (`Settings F5`). Library rows wrap cleanly (`overflow-wrap: anywhere`), show per-row `aria-busy` state on `Refresh` (`Settings F9`), give repeated `Refresh`/`Edit`/`Remove` buttons library-specific `aria-label`s (`Settings F17`), and prevent Dropbox token entry from silently overwriting an existing Dropbox source (`Settings F12`). *Garden* pairs live path-preview hints with single-column stacking below `640px` (`Settings F17`); *Reading* replaces fake export test cards with real export actions (*Export all notes as .zip*, *Export highlights*—`Settings F3`) and consolidates Apple Shortcuts into one accurate `#clip` guide (`Settings F6`); *Edit Library* uses blank-on-edit masked credential inputs with *"Token saved"* state + inline `role="alert"` validation (`Settings F1`); *App* renders real `<button>` controls instead of clickable `<p id="storage-info">` (`Settings F8`), guards `#clear-books-btn` with a count/MB confirmation sheet (`Settings F2`), documents all keyboard shortcuts (`Feed F8`), and tucks System Diagnostics quietly under an *Advanced* disclosure (`Settings F14`).

### 9. Forms, Confirmation Sheets & Feedback
*High-trust validation, teaching empty states, and quiet peripheral sync status.*
- **Inputs & Disclosures**: `44px` tall, `8px` radius, `1rem` text on `--bg-surface` with `1px solid var(--border-subtle)` → `--action` focus ring. Inline `role="alert"` errors appear directly beneath invalid fields; status hints carry `aria-live="polite"`.
- **Confirmation Sheets (`confirmSheet()`)**: Centered `12px` `<dialog>` (`padding: 20px` top and sides, `aria-labelledby`, zero cramped top edge) used for every destructive or irreversible action—never `window.confirm()`.
- **Empty States**: Calm, teaching guidance with one primary action and clear recovery (e.g., *"No notes match '…'"* with a one-tap **Clear filters** button—`Notes F9`), never bare *"Nothing here"*.
- **Toasts & Sync Dot**: Inverted `8px` `.toast` (`2.6s` info, `5s` action, `10s` undo) using `--marker` action text. Background sync errors never spam toasts—they quietly set `#sync-dot` to `--status-err` (`DESIGN_NOTES.md §12`).

---

## Do's and Don'ts

### Do:
- **Do** use the semantic CSS tokens (`--bg-canvas`, `--bg-surface`, `--bg-sunken`, `--bg-elevated`, `--text-primary`, `--text-secondary`, `--text-muted`, `--border-subtle`, `--border-strong`, `--focus-ring`, `--accent`, `--accent-hover`, `--accent-soft`, `--accent-ink`, `--status-{ok,err,warn,info}` with their `-ink`, `--highlight-bg`, `--radius-{sm,md,lg,pill}`, `--font-ui`, `--font-mono`, `--font-reading`, `--motion-*`) or the app aliases in `src/style.css:31-52`, keeping every text/surface pair ≥`4.5:1` WCAG AA across day, night, and all four reader themes, and pairing every fill with its `-ink`.
- **Do** preserve the two-layer surface model: the shared Operate shell (`--bg-canvas` day `oklch(96.0% 0.012 102)`) and the app's Warm Archival reading/writing sheet (`#fbf9f5` / `#1e1e1d`, or the chosen `data-reader-theme`), scoping reader-sheet colours onto `.reader[data-reader-theme]` so nested popovers never lose contrast.
- **Do** use the shared radius scale (`--radius-sm`/`--radius-md`/`--radius-lg`/`--radius-pill`) and `44px` minimum height across every button, input, and tab, reserving `--radius-pill` for botanical growth tags and filter chips and `3px 7px 7px 3px` for `2:3` book covers.
- **Do** keep Operate chrome on the shared `--font-size-*` scale in `--font-ui` (`Cabin`), author reading/writing prose in `--font-reading` (`Literata`) at a `62–68ch` measure, and use `tabular-nums` on every count, size, and percentage.
- **Do** implement all 7 component states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`), skeleton loaders instead of centered spinners, native semantic HTML (`<main>`, `<h1>`, `<button type="button">`, `<progress>`, WAI-ARIA Tabs), and `inert` on closed drawers and hidden reader chrome.
- **Do** enforce zero-data-loss Operate ergonomics: autosave drafts for both new and existing notes, guard `Back`/`Escape`/`popstate` with `canClose()`, pop exactly one overlay layer per `Escape`, lock `Save` against re-entrancy, and replace every `window.confirm()` with `confirmSheet()` + Undo where reversible.
- **Do** keep Readover's single four-stage botanical taxonomy (`Seed → Sprout → Sapling → Tree`, plus `Done` and `Pruned`) and plain botanical voice across every surface, with zero external CDN dependencies and full `URL.createObjectURL()` revocation.
- **Do** treat themes as `ui-themes` (`../ui-themes`): add or change a theme upstream in `themes/<id>/`, validate with `npm test` there, re-vendor with `node scripts/sync.js <app-dir>`, and keep any theme artwork out of the `68ch` `.writer-sheet`. Never hand-edit `vendor/ui-themes`.

### Don't:
- **Don't** place uppercase kickers or eyebrows above headings—this is an unconditional craft-floor ban; delete the label and let spacing and heading weight do the work.
- **Don't** draw a colored stripe down one side of a rounded box, add zero-offset colored glows (`box-shadow: 0 0 14px ...`), nest cards inside cards, build hero-metric SaaS grids, or apply decorative `backdrop-filter: blur()` to static chrome.
- **Don't** use Unicode symbols or emoji (`☁`, `▶`, `📋`, `···`, `✕`, `↔`, `“`, `#`) in place of the 24×24 SVG icon set, or ship mixed button shapes within the app (`999px` pill in one place, `8px` rectangle in another).
- **Don't** let a theme alter layout, navigation, controls, copy/metaphors, or place photographs, busy textures, or animated artwork *behind* prose inside the `68ch` reading/writing column, and never precache unused themes into `SHELL` in `sw.js`.
- **Don't** reference undefined tokens (there is no `--bg`, `--surface`, `--accent-success-text`, `--mark`, `--bg-hover`, `--bg-shell`, `--bg-sheet`, `--ink-muted`, or `--status-*-bg`/`-border`), hardcode theme colours or light-mode hexes with `!important` in app CSS, use a `--status-*-text` token as a background, or place `#ffffff` text on a fill (use the fill's `-ink`).
- **Don't** stuff multi-tab workbenches (Settings, Knowledge Observatory) into `<dialog>` modals, or rely on Reels-style icon-only floating rails where labeled standard controls belong.
- **Don't** apply `padding-top: env(safe-area-inset-top)` to bottom-anchored toolbars, strip `:focus-visible` with bare `outline: none`, attach click handlers to `<h2>`/`<div>`/`<p>`, nest interactive controls inside other interactive controls, or use inline `style="..."` attributes (use CSS classes/data-attributes and `hidden` to eliminate CSP `'unsafe-inline'` reliance).
- **Don't** wipe the Feed queue on accidental brand/tab taps, drop active filters on background sync, silently overwrite existing cloud sources, leave highlights one-way without edit/delete in EPUB/PDF viewers, surface raw `err.message` strings or silent `console.error` failures, interrupt reading with passive background-sync error toasts, or expose internal note kinds (`capture`, `literature`, `atomic`) or cold bibliometric jargon (*Network Density*, *Downstream Citation Yield*).
