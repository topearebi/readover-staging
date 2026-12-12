# 0006 GitHub sign-in is wanted, method not yet chosen

2026-12-12 · Tope · Card: RO-02 (partly answered)
Replaces: none · Replaced by: none

## Context
Signing in to GitHub means pasting a token, which is hard for less technical users. A browser app cannot use GitHub's device sign-in on its own.

## Decision
Sign-in without pasting a token would help, and a public release is highly likely to need it. It is not a high priority. The method is not chosen.

## Consequences
- Pasting a token stays the way to sign in for now.
- RO-99 tests whether a small relay works.
- A database of our own may be considered later.
