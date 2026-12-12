# 0023 Services are judged case by case

2026-12-12 · Tope · Card: none (Tope, in conversation)
Replaces: 0022 · Replaced by: none

## Context
Record 0022 dropped the architecture spec's rules against services (P2, D12, §1.4). Tope then said that instead of a complete removal there should be criteria: the decision depends on complexity, size, effort and price. The spec does not reflect this.

## Decision
There is no blanket ban on external services, and no blanket permission. Each one is judged on:

| Question | What to check |
|---|---|
| Value | What it improves for the user |
| Performance | Effect on speed and offline use |
| Size | What it adds to the app |
| Compatibility | Whether it works wherever the PWA does |
| Complexity and effort | Work to build and to maintain |
| Price | Cost now and as users grow |

- Build it if the value is clear and the cost to performance, size and compatibility is small.
- If it is paid, first research its limits, capabilities and free tier, including what happens when the free tier runs out.
- Otherwise, it comes to Tope as a decision, with these answers filled in.

## Consequences
- Each card that adds a service states these answers.
- The core app still needs no account, and Readover stays a PWA (0021).
