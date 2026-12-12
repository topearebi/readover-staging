# 0015 Links broken outside Readover are repaired only on a tap

2026-12-12 · Tope · Card: RO-68
Replaces: none · Replaced by: none

## Context
Renaming a note in Readover already updates links to it. Links can also break through other apps, Git or a file manager.

## Decision
Readover may suggest a fix. Nothing changes until the user taps, and unclear cases are only reported.

## Consequences
- The library health check (RO-67) stays read-only; repair is later work.
- Moves inside Readover that leave links broken are bugs (RO-129).
