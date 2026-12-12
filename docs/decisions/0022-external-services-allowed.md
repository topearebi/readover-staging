# 0022 External services are allowed where they improve the app

2026-12-12 · Tope · Card: none (Tope, in conversation)
Replaces: none · Replaced by: none

## Context
The architecture spec ruled out services that had to be run or paid for (P2, D12) and a hosted backend (§1.4). Tope said those rules were mostly about cost and about the app being built entirely on GitHub.

## Decision
The rules are dropped where a service improves what Readover does. Cloudflare Workers and its services may be used where they add value. Paid services are acceptable once Readover earns money. The core app needs no user account.

## Consequences
- Server features such as sign-in, capture and sharing can be planned. Each still needs its own approval.
- Readover stays a PWA (0021).
- `docs/architecture-spec.md` P2, D12, §1.4 and §5.5 do not reflect this.
