# RO-90: An update never reloads the app while you are working

Status: approved by Tope, 2026-12-13.
High risk: data loss.

## The card

**Outcome:** A new version waits until the user chooses to update.

**Acceptance criteria**
1. A failing test reproduces it first: installing a new version reloads an open page.
2. Given a new version is installed, then the open page is not reloaded.
3. Given a new version is waiting, then the update banner appears.
4. Given "Update now" is tapped, then the app reloads on the new version.
5. Given the banner is dismissed, then the current page keeps running.
6. Given unsaved writing, when "Update now" is tapped, then the app does not reload, the writing stays on screen, and a
   message says to save or discard it first.
7. Given a first visit, then the page does not reload itself.

**Out of scope:** changing what the update banner looks like. Writer safety and new autosave (RO-09).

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

## Review fixes (2026-12-13, approved by Tope)

These replace step 5's "not hidden or inert". For each, write the test first and see it fail.

1. **A closed writer must not block the update.** A title typed and then discarded leaves "Update now" refusing for
   ever. In `hasUnsavedWriting`, ignore the writer title when it or any ancestor is `hidden`
   (`title.closest('[hidden]')`), as for textareas.
2. **Text behind another layer is still unsaved.** Skip only `hidden` fields, not `inert` ones: an overlay over the
   writer makes it `inert` while its text is still unsaved. A closed writer is already `hidden`.
3. **The banner stays tappable over full-screen overlays.** In `pushOverlay` (`src/ui/overlay.js`), do not make
   `#sw-update-banner` inert. Modal dialogs still block it; leave that. No change to the banner's look.

Tests: open an overlay with `pushOverlay` and check the banner is not inert; with writing in an `inert`, not hidden,
writer, "Update now" shows the message and sends nothing; with a title and body left in a `hidden` writer, "Update now"
proceeds. Use the writer's real structure: `hidden` and `inert` sit on the container, not on the field.

## Review fixes, second round (2026-12-13, approved by Tope)

4. **The message must be visible over the writer.** `#toast` has `z-index: 60` and `.writer-canvas` has `100`, so "Save
   or discard your writing before updating." is hidden. Put the toast above every full-screen overlay.
5. **The banner must fit a narrow screen.** At 390px and below it is wider than the screen and the dismiss button is off
   screen. At 320px and up, both buttons must be fully on screen; the text may wrap. Keep its colours, shape and place.
   This is the one change allowed to the banner's look.

Tests: add them to `test-sw-update.js`, reading `src/style.css`: the toast's `z-index` is above the writer's, and the
banner has a width rule that keeps it inside the viewport.
