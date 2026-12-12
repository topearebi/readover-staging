# 0012 Version 1 stays fast with 10,000 notes

2026-12-12 · Tope · Card: RO-50
Replaces: none · Replaced by: none

## Context
The size of note library that version 1 must stay fast with sets the benchmark pass mark and whether a different search engine is needed.

## Decision
Promise 10,000 notes. Measure 50,000 too, without failing on it.

## Consequences
- RO-127 measures 1,000, 10,000 and 50,000 notes.
- SQLite in the browser (RO-65) is looked at only if 10,000 misses the targets.
- `docs/architecture-spec.md` §14.1 and §16 state targets at 50,000 and do not reflect this.
