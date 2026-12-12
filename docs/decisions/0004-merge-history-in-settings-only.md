# 0004 Automatic merges are listed in Settings only

2026-12-12 · Tope · Card: RO-08

## Context
After Readover merges two versions by itself, the user may want to check the result.

## Decision
A "Recent merges" list in Settings, with the text from before. No chip on the note and no message.

## Consequences
- A wrong merge may go unnoticed.
- This replaces the chip in `docs/architecture-spec.md` §7.3; the spec is not yet corrected.
- Conflict copies are still announced (RO-82).
