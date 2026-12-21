# 0025 The Cloudflare move precedes promoting writer safety v4.2.0

2026-12-21 · Tope · Cards: `#129` (RO-145), `#136` (RO-152); review `ops-hub/records/2026-12-21-readover-sync-storage-review.md`
Replaces: none · Replaced by: none

## Context
The architecture plan puts the move to Cloudflare before v4.2. Writer safety is now targeted at `v4.2.0`
(`specs/writer-safety.md`). An address change is per-origin: it strands local-only data and re-registers OAuth
redirect URIs (architecture spec §19.2), so promoting a release before the move means migrating every device twice.

## Decision
Do the Cloudflare static move (`RO-148`, `RO-149`, `RO-150`, `RO-152`) before promoting writer safety `v4.2.0` to
production. Writer safety stays client-side and can be built and tested on either origin; only the production
promotion waits for the move.

## Consequences
- `RO-152` (move devices) precedes the `v4.2.0` production promotion; `docs/product/roadmap.md` is updated to match.
- The Worker integration `RO-148`/`149`/`150` becomes nearer-term, on the critical path to the writer-safety release.
- One origin migration, not two.
