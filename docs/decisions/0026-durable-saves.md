# 0026 A save is durable: on device, queued, and mirrored encrypted

2026-12-21 · Tope · Card: `#86` (RO-100); review `ops-hub/records/2026-12-21-readover-sync-storage-review.md`
Replaces: none · Replaced by: none

## Context
Notes were only ever trusted in GitHub, because git was the only provider the client could use that gave no-clobber
writes, an offsite copy and recoverable history at once (architecture spec §2 baseline, §5.2 capability matrix).
Records 0022 and 0023 dropped the "no hosted backend" rule (spec P2, D12, §1.4), and a Cloudflare Worker static host
now exists, so a server may sit on the sync path. The open question was whether notes can be saved reliably anywhere,
or whether "notes in git alone" should stand.

## Decision
Notes stay plain Markdown files the user owns (P1, P3); the server is never the only copy. A **reliable save** is
defined as: **on the device, queued, and mirrored as ciphertext the server cannot read.**

- The local store stays the source of truth on the device; the app reads and writes offline with no server.
- A **durable server-side outbox** lets a queued write outlive the tab (today the browser queue is GitHub-only).
- The **zero-knowledge layer** (record 0024, layer 3; `RO-100`) keeps an encrypted copy keyed by a device key, so
  durability and history no longer depend on the provider's own features.
- Providers are described **honestly** (capability matrix §5.2, proved by `RO-128`): GitHub and Dropbox can be a
  primary home; WebDAV, S3 and R2 rely on versioning or the encrypted copy; folders and the device are convenience.
- GitHub stays first-class and recommended, but as the best BYOS provider, not a requirement.

## Consequences
- `RO-100` grows to cover the durable outbox and the encrypted copy, not just a hosted data home.
- Every new sync or storage card states which of the four reliability properties (no-clobber, durable offsite copy,
  recoverable history, offline read/write) it serves, and which layer it belongs to (record 0024).
- The spec non-goal "a database as source of truth" (spec §1.4) still holds: the encrypted copy may be the only
  *offsite* copy, never the only copy.
- Spec §1.4 and §2 wording that treats GitHub as the assumed home is corrected when `RO-106` is written.
