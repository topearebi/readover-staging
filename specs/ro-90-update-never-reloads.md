# RO-90: An update never reloads the app while you are working

Status: waiting for Tope's approval. Do not build until this line says approved.
High risk: data loss.

## The card

**Outcome:** A new version waits until the user chooses to update.

**Acceptance criteria**
1. A failing test reproduces it first: installing a new version reloads an open page.
2. Given a new version is installed, then the open page is not reloaded.
3. Given a new version is waiting, then the update banner appears.
4. Given "Update now" is tapped, then the app reloads on the new version.
5. Given the banner is dismissed, then the current page keeps running.
6. Given unsaved writing, when "Update now" is tapped, then it is saved before the reload.
7. Given a first visit, then the page does not reload itself.

**Out of scope:** changing what the update banner looks like. Writer safety and new autosave (RO-09).

## Proposed change to criterion 6 (needs Tope)

Only some new notes are autosaved as drafts. Edits to existing notes, notes started from a source, and thoughts typed
in sheets are not saved anywhere. Saving them would mean writing unfinished text into the library, or building RO-09.

Proposed wording: **Given unsaved writing, when "Update now" is tapped, then the app does not reload, the writing stays
on screen, and a message says to save or discard it first.**

## How it happens now
- `sw.js`: `install` ends with `self.skipWaiting()`, so a new worker takes over at once.
- `src/app.js`: any `controllerchange` calls `window.location.reload()`. This includes the first visit, because
  `activate` calls `clients.claim()`.

## Steps
1. Write the failing tests in a new `test-sw-update.js` and add it to the `test` script. Run it and keep the failing
   output for your report. The pre-commit hook rejects failing tests, so do not commit them on their own.
2. `sw.js`: remove `skipWaiting()` from `install`. Keep the `SKIP_WAITING` message handler and `clients.claim()`.
3. Move the update logic out of `src/app.js` into `src/sw-update.js` so it can be tested. Add it to `SHELL`.
4. Reload on `controllerchange` only in a tab where the user tapped "Update now". Every other tab keeps running, even
   though the worker changed. In such a tab the banner stays, and its button reloads that tab, with the same check as
   step 5.
5. When "Update now" is tapped, check for unsaved writing **before** sending `SKIP_WAITING`. Unsaved writing means an
   open (not hidden or inert) `textarea` or `contenteditable` with text in it, or a writer title with text in it. If
   there is any, show a message with the existing `toast` and do nothing else.

## Tests (one per criterion; criterion 1 is the failing run)
- 2: the worker's `install` does not call `skipWaiting`; a `controllerchange` nobody asked for does not reload.
- 3: a waiting worker, and a newly installed one, both show the banner.
- 4: tapping the button sends `SKIP_WAITING`, and the following `controllerchange` reloads once.
- 5: dismissing hides the banner and nothing reloads.
- 6: with text in the writer, and separately in a sheet's textarea, the tap sends nothing and does not reload.
- 7: with no previous controller, `controllerchange` does not reload.
- Also: a second tab does not reload when the first one updates.

## Constraints
- No new dependencies. No version number changes. No change to the banner's look.
- Do not change how app files are fetched or cached.

## Verification
`npm test`. A person then checks in a real browser; the builder does not do this.

## Known limit, not fixed here
Until an old tab is reloaded, a module it loads late may come from the new version, because app files are fetched from
the network first. If that shows up, it needs its own card.
