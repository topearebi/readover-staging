# Readover agent rules

These rules are for the agent building a spec. An agent writing or reviewing specs follows the ops hub rules.

A static web app: plain ES modules, no build step, hosted on GitHub Pages. People keep their notes in it, so losing or
overwriting their text is the worst failure.

## Your job
Read this file, then the card (copied into your spec), then the records and documents it links, then the rest of the
spec. Decision records a card cites are in `docs/decisions/`.

- Pick up: build the one spec you are given, `specs/<nn>-<slug>.md` (`<nn>` is the issue number; older specs are named `ro-nn-...`), in the worktree and branch you were opened in.
- Finish: see "Finishing". The task board is handled elsewhere.

## Commands
- Install: `npm ci`
- All tests and lints: `npm test`
- One test file: `node test-<name>.js`
- Run the app: `npm start` (port 3000)
- Staging: https://topearebi.github.io/readover-staging/

## Areas
writer, reader, feed, capture, sync, storage, settings, ui, build.
High risk, so say when your change touches one: data loss, sign-in and tokens, money, data migration.

## Shared Theme System (`ui-themes` 2.1)
Visual themes and tokens are shared with Hub, Rally, Reflex and future projects, in the private repo `topearebi/ui-themes` (cloned at `../ui-themes`, vendored here as `vendor/ui-themes` with the version and commit recorded in `themes.lock.json`).
- **Before any UI/CSS work, design review, or new component:** read `../ui-themes/THEMING.md` and `../ui-themes/INTEGRATION.md`, then the active theme's `BRIEF.md` (`vendor/ui-themes/themes/<id>/BRIEF.md`). Consume the semantic CSS tokens (`--bg-canvas`, `--bg-surface`, `--bg-sunken`, `--bg-elevated`, `--text-primary`, `--text-secondary`, `--text-muted`, `--border-subtle`, `--border-strong`, `--focus-ring`, `--accent`, `--accent-hover`, `--accent-soft`, `--accent-ink`, `--status-{ok,err,warn,info}` each with its `-ink`, `--highlight-bg`, `--radius-{sm,md,lg,pill}`, `--font-ui`/`--font-mono`, `--motion-*`) instead of hardcoding hex/rgb, font families, radii or easing. Pair every fill with its `-ink` partner: never put `#ffffff` on a fill, and never use a `--status-*-text` token as a background (it is a foreground colour for labels, links and icons on a surface).
- **When creating or updating a shared theme (palette, contrast, radii, principles):** edit `../ui-themes/` first, run `npm test` or `node scripts/validate.js` there, then vendor it here with `node scripts/sync.js <app-dir>` (writes `vendor/ui-themes` and `themes.lock.json`). Never hand-edit `vendor/ui-themes`. Bump the Service Worker cache version after a sync.
- **Boundary:** `ui-themes` owns the portable skin layer (`data-theme` × `data-mode`: palette, contrast floors, radii, type scale, motion budgets, high-contrast/forced-colours/print). Readover owns its layout, component anatomy, its app-token alias map (`--paper`/`--card`/`--ink`/`--line`/`--action`/`--marker`/`--healthy`/… in `src/style.css:31-52`) and its independent book-reader comfort modes (`paper`/`sepia`/`dark`/`night`, `data-reader-theme`).
- **Runtime duties:** the `ThemeEngine` adapter in `src/theme.js` is the only switchboard (it owns `ui-theme`/`ui-theme-night`/`ui-color-mode`, writes `data-theme`/`data-mode`, and mirrors the choice into `readover.prefs`); mount the standard controls with `mountAppearance`; set `data-motion-profile="readover"` on `<body>`; never hardcode theme ids (build lists from the engine) or write your own startup script.

## Never
- Never force-push. Never touch the `production` remote: a push there goes live to users.
- Never change the acceptance criteria, or weaken or delete a test to make it pass. If the spec is wrong or unclear,
  stop and say so.
- Never add a dependency or load anything from a CDN. Libraries live in `vendor/<name>-<version>/`; an update is a new
  folder, never an edit.
- Never put secrets, tokens or personal data in the repository. It is public.
- Never change version numbers. Releases are done by Tope.

## Building
- Build only what the criteria ask.
- One test per criterion, written from the criterion. For a bug, make the test fail first.
- A new test file must be added to the `test` script in `package.json`, or it never runs.
- A new runtime file must be added to `SHELL` in `sw.js`, or the app breaks offline.
- Book content, note text and anything from a library is untrusted: never let it run as code.
- A sync or save must never silently overwrite or delete the user's text.
- Tests that run git must remove inherited `GIT_*` variables: the pre-commit hook sets them, and they make git act on
  this repository.
- If behaviour changes, update `spec.md` or the document the spec names.

## Finishing
1. `npm test` passes.
2. Commit with a message starting `[#nn]`, the GitHub issue number. (`RO-nn` numbers on older work are from Todoist and are not used for new work.)
3. Get an independent review from a different model family (ops hub `wiki/procedures/development-workflow.md`) and fix what it finds.
4. `git merge --no-ff` into `main`, `git push origin main` (this updates staging only), and delete the merged branch and worktree. No pull request. For a high-risk area, or if Tope asked to see it first, do not merge: ask.
5. Report one line per criterion: the test that proves it, or "not proven". Include the test command's last lines. If anything is not merged and pushed, name the branch and why.

Order of work: `docs/product/roadmap.md`. Where
`docs/WORKFLOW.md` disagrees with this file, this file wins.
