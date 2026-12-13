# 0010 Tokens stay in the browser, with safeguards

2026-12-12 · Tope · Card: RO-53
Replaces: none · Replaced by: none

## Context
Readover has no server, so GitHub, Dropbox, WebDAV and S3 credentials are stored unencrypted in the browser.

## Decision
Keep them in the browser, with safeguards: a strict content policy, tests that hostile content cannot run, a security page and a way to wipe the device.

## Consequences
- Any script that runs inside the app could read the tokens, so the safeguards matter.
- Cards: RO-96 (content policy — built; verification in `docs/ro-96-verification.md`), RO-45 (tests), RO-98
  (`SECURITY.md`), RO-46 (wipe). The other cards are not built yet.
