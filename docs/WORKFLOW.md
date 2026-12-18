# Readover Development & Verification Workflow

This document defines how features, bug fixes, and architectural changes in Readover are planned, implemented, tested, and certified **Done**.

---

## 1. Two-Layer Tracking Model

| Layer | Home | Purpose |
|---|---|---|
| **Control Board** | GitHub Project **`Readover`** (issues, referenced as `#nn`) | Human-facing Kanban status, priorities, blocking decisions, and per-issue **Audit Log** (issue comments). |
| **Technical Truth** | In-repo Markdown (`spec.md`, `docs/architecture-spec.md`, `docs/writer-workspace-spec.md`) | Detailed design contracts, Acceptance Criteria (ACs), and architectural constraints read natively by coding agents. |

Every branch, commit, and spec update should reference its GitHub issue number (e.g. `#10`).

The `RO-nn` numbers on older issues, specs, tests and decision records come from when the board was on Todoist. They are no longer used for new work. Issue titles still carry them, so searching the issues for `RO-nn` finds the matching `#nn`.

---

## 2. Acceptance Criteria (AC) vs. Definition of Done (DoD)

### Acceptance Criteria (Per Ticket)
Before writing code, every ticket must have unambiguous, testable ACs — preferably in **EARS format**:
> **When** [trigger / condition], **the system shall** [observable behaviour].

- Focus on observable outcomes and explicit edge cases, not implementation internals.
- Every AC should map 1-to-1 to an automated test (or a named manual/browser check when DOM mocks cannot cover it).

### Definition of Done (Repo-Wide Gate)
A ticket is **not** ready for certification until all of the following pass:

1. **Automated tests:** `npm test` passes (`lint-no-undef`, `lint-css`, `test-pwa-capabilities`, `test-interactive-views`, `test-cold-boot`, `test-full-suite`), including new tests covering every ticket AC.
2. **Real-browser verification:** Once the dev-only Playwright smoke suite is added, relevant browser scenarios pass (undo, IME, layout, touch, iframes). Until then, UI/browser-specific fixes require a real-browser check.
3. **Structural guards:** Any new runtime asset is added to `sw.js` `SHELL`, passes AST linkage, and introduces no new undeclared identifiers or dead code.
4. **Independent review:** A different model/agent (never the implementing agent) reviews the `git diff` against the ticket's ACs and checks for regressions.
5. **Traceability:** Commit message references `#nn`, affected spec docs are updated if behaviour changed, and a comment on the issue (its **Audit Log**) records the commit SHA and verification summary.

---

## 3. Ticket Lifecycle (4 Gates)

1. **`Ready (Next Up)` → `In Progress`**
   - Confirm the ticket's ACs are clear and no blocking decision (`Needs Decision`) applies.
   - Create an isolated worktree branch: `git worktree add -b <tool>/<nn>-<slug> ../readover-<nn> HEAD`, where `<nn>` is the issue number.
2. **`In Progress` → `Verify / Dogfood`**
   - Implement the minimal change to satisfy the ACs and add corresponding tests.
   - Run `npm test` and any targeted checks; confirm everything is green.
   - Complete an **independent review** of the diff against the ACs.
   - **Rule:** An agent may move a ticket to `Verify / Dogfood`, **never** directly to `Done`.
3. **`Verify / Dogfood` → `Done`**
   - Owner reviews the diff / real-device behaviour (or accepts the automated evidence).
   - Merge to `main`, remove the worktree, comment the commit SHA + verification note on the issue, and close it.
