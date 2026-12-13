# Readover agent rules

These rules are for the agent building a spec. An agent writing or reviewing specs follows the ops hub rules.

A static web app: plain ES modules, no build step, hosted on GitHub Pages. People keep their notes in it, so losing or
overwriting their text is the worst failure.

## Your job
Read this file, then the card (copied into your spec), then the records and documents it links, then the rest of the
spec. Decision records a card cites are in `docs/decisions/`.

- Pick up: build the one spec you are given, `specs/ro-nn-<slug>.md`, in the worktree and branch you were opened in.
- Finish: see "Finishing". Then stop. Review, pushing, pull requests and the task board are handled elsewhere.

## Commands
- Install: `npm ci`
- All tests and lints: `npm test`
- One test file: `node test-<name>.js`
- Run the app: `npm start` (port 3000)
- Staging: https://topearebi.github.io/readover-staging/

## Areas
writer, reader, feed, capture, sync, storage, settings, ui, build.
High risk, so say when your change touches one: data loss, sign-in and tokens, money, data migration.

## Never
- Never push. Never touch the `production` remote: a push there goes live to users.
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
2. Commit with a message starting `[RO-nn]`.
3. Report one line per criterion: the test that proves it, or "not proven". Include the test command's last lines.

Order of work: `docs/product/roadmap.md`. Where
`docs/WORKFLOW.md` disagrees with this file, this file wins.
