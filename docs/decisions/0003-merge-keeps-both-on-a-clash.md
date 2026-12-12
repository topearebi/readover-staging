# 0003 A merge keeps both versions when they clash

2026-12-12 · Tope · Card: RO-51

## Context
Two devices can change the same frontmatter key or paragraph. Picking a winner would move writing out of the note, and the winner could depend on which device merged.

## Decision
Changes that do not clash are merged. Lists merge additions and removals. A real clash makes a conflict copy. Automatic dates such as `updated` take the later value.

## Consequences
- Some conflict copies remain.
- `docs/architecture-spec.md` §7.2 to §7.4 still describe picking a winner and a log of the losing text. This record replaces that; the spec is not yet corrected.
