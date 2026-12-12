# 0014 Duplicate note ids are healed only when the first copy is known

2026-12-12 · Tope · Card: RO-52
Replaces: none · Replaced by: none

## Context
Stage 6 gives notes an `id` so lineage survives a rename. Copying a file outside Readover gives two files the same `id`.

## Decision
The file at the first recorded path keeps the id and the other gets a new one on its next save. If the app cannot tell which was first, it changes neither and lists both.

## Consequences
- Some duplicates stay until the user fixes them.
- `docs/architecture-spec.md` §4.1 does not cover the case where the first path is unknown.
