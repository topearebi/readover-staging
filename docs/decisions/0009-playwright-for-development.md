# 0009 Playwright for development testing

2026-12-12 · Tope · Card: RO-07
Replaces: none · Replaced by: none

## Context
Browser bugs could reach daily use without a browser test suite.

## Decision
Adopt Playwright as a development-only tool. Scope testing to the change: the full suite for shared code and releases, and agent walkthroughs only for what scripts cannot check.

## Consequences
- One development dependency; none in the app at run time.
- RO-17 can start.
- Type checking is a separate question (RO-94).
