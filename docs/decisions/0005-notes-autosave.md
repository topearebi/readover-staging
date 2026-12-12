# 0005 Notes save themselves

2026-12-12 · Tope · Card: none (Tope, in conversation); cards RO-55 to RO-58, RO-71 to RO-84
Replaces: none · Replaced by: none

## Context
Writing could be lost by leaving the writer, reloading, using two tabs or syncing. Preserving writing is the priority.

## Decision
Notes save automatically, new and existing. A new note exists from the first typed character. Unfinished notes sync. A conflict keeps both versions and never interrupts.

## Consequences
- There is no Save or Discard question on leaving, and no Overwrite choice on a conflict. This ends the earlier close-guard sheet and Overwrite option.
- `docs/writer-workspace-spec.md` §2.1, §2.3 and §2.4 are out of date until the build updates them.
- When to send changes is set by RO-83.
