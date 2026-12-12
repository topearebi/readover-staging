# 0013 Type checking starts with Stage 1

2026-12-12 · Tope · Card: RO-94
Replaces: none · Replaced by: none

## Context
Type checking with JSDoc and `tsc --checkJs` could be turned on now or with Stage 1.

## Decision
Turn it on with Stage 1, so the writer fixes are not delayed.

## Consequences
- Stage 0 fixes ship without it.
- It runs in development and CI only; the app stays plain JavaScript.
- It is part of the Stage 1 epic (RO-15).
