# Readover Architecture Specification

**Version:** 0.1.3 — **DRAFT for owner review** (0.1.1: GitHub device-flow test result, §5.5. 0.1.2: D12 reworded, D13 added, new §19, offline-completeness rule §6.6. 0.1.3: D14 open-source licensing decision; §19.3/§19.7/§19.9 updated)
**Date:** 2026-11-22
**Baseline:** HEAD `fe00bb3` (v4.0.0). Current behaviour is described in [`../spec.md`](../spec.md).
**Related:** [`writer-workspace-spec.md`](writer-workspace-spec.md) (UI spec; to be revised to depend on this document).

> **Nothing in this document is implemented.** It defines target contracts, the order to reach them, and
> the evidence that must exist before each step is trusted.
>
> **Evidence tags** used throughout:
> **[V]** verified in the current code (file reference given) ·
> **[P]** proposal/decision for owner review ·
> **[?]** an external fact (a provider API, a browser feature) written from memory that **must be verified
> before it is relied on** ·
> **[T]** a numeric target to be validated by the benchmark in §14, not a measured result.

---

## 1. Purpose, principles and recorded decisions

### 1.1 What Readover is for (owner's words, condensed)

A personal note system usable **from any device** (phone, laptop; iOS, Android, Windows, ChromeOS) that feels
native, **costs nothing to run** and has **no sync subscription**. Notes are plain Markdown: fast, light and
readable by other tools and AI agents. People capture **highlights and passages** from articles, books and
papers and keep accurate references. As a library grows, notes die; the **feed** (a "reels for text") makes old
notes and highlights resurface so they stay alive. Own writing and quoted material are kept distinct. A
**library** holds books and documents for reading. A **canvas/map** shows how a thought grew and how notes
relate.

### 1.2 Principles

| # | Principle | Consequence |
|---|---|---|
| P1 | **Files are the truth.** The user's notes are Markdown files in storage they own | The app never holds the only copy of meaningful state in a hidden database; every index is rebuildable |
| P2 | **Nothing the owner must run, pay for, or keep alive for the app to work** | All sync, merge and indexing run in the client; users bring their own storage. Optional conveniences (relay, shared app key) obey the three rules in D12 |
| P3 | **Local-first, provider-neutral** | The UI reads only the local store. Providers are transports with declared capabilities (§5) |
| P4 | **Non-technical first, advanced second** | Defaults need no tokens, terms or decisions; complexity lives behind an Advanced level (§12) |
| P5 | **Never lose, never block, never ask** | Conflicts resolve automatically and non-destructively (§7); no conflict dialogs on the main path |
| P6 | **Plain and portable** | No CRDT state or opaque blobs beside the notes; frontmatter conventions are simple and documented |
| P7 | **Write one side of a relationship, compute the other** | Lineage and links are stored on the child/source note only; reverse edges are derived by the index |
| P8 | **Measure before architecture** | Engine choices (§8) are gated on the benchmark, not on taste |
| P9 | **Contracts are tested** | Each contract here has a conformance or property test (§15) so this document cannot drift |
| P10 | **No data-changing surprises** | Connecting a vault never rewrites it; identifiers and fields are added lazily on first real edit |

### 1.3 Decisions recorded (owner, 2026-11-22)

| ID | Decision |
|---|---|
| D1 | **Phase 0 writer safety fixes ship first as a patch release** |
| D2 | **Lineage is the primary model of note evolution** (derive a new note, keep the original). In-place **snapshots are deferred**; this spec leaves an extension point (§9.4) |
| D3 | **One feed, many filters.** No separate feed pages. Filter by origin, library/storage, folder, kind, growth, starred |
| D4 | **Generated maps and lineage timelines first; an authored canvas later** (§10) |
| D5 | **Articles: passages by default, never whole pages by default.** Three levels (§9.3): reference-only (default), read-to-quote (temporary cache), keep (explicit) |
| D6 | **Non-technical users are the first target;** advanced functions sit behind Advanced settings |
| D7 | **Docking writer** (no writer-first flow); after Save the writer stays open for continued writing (writer spec §8) |
| D8 | **IndexedDB version bumps are accepted** |
| D11 | **Graft writes one side only** (the grafting note); the other side is derived from backlinks (§4.4). Decided 2026-11-22 |
| D12 | **Services are allowed only under three rules.** (R1) **No service on the read, write or sync path**; at most one on the sign-in path. (R2) **Zero cost to the owner at hand-off scale**: free tier or none, with a hard stop (not a bill) at the limit. (R3) **Every optional service has a fallback** that works without the owner (token pasting, bring-your-own app key, self-hosting instructions). A secret-less relay and a shared Dropbox key are therefore *permitted as conveniences*, not requirements (§5.5, §18). Replaces the earlier blanket "no project-operated services". Decided 2026-11-22 |
| D13 | **Distribution:** the owner does **not** want the public to use the owner's own domain. Primary channels are **self-hosting from a GitHub template** and **store listings** (Google Play, Microsoft Store; small one-time fees accepted); the build must be **store-ready** and **origin-agnostic** (§19). Decided 2026-11-22 |
| D14 | **Open source under Apache-2.0, contributions by DCO sign-off (no CLA), with a separate trademark policy for the name and icon.** Contributions and donations welcome. Channels: GitHub (releases, Obtainium), F-Droid, Google Play, Microsoft Store, and the Apple App Store at a token price if feasible (§19.3, §19.7). Decided 2026-11-23. Not yet applied to the repository |
| D10 | **GitHub sign-in method is deferred.** A measured test (§5.5) shows a browser-only app cannot use GitHub's device flow. Until the owner decides on a relay/function, GitHub keeps **guided token pasting** (Advanced). Nothing else in this spec is blocked by this |
| D9 | **No wholesale rewrite or language change.** Build by replacement behind interfaces; type-check with JSDoc + `tsc --checkJs` if adopted (§15.4) |

### 1.4 Non-goals

Realtime multi-user editing; end-to-end encryption of notes at rest (conflicts with P6 and agent
readability); a hosted backend; a database as source of truth; WYSIWYG editing; storing whole web pages by
default.

---

## 2. Baseline: what exists and where it stops scaling

All **[V]** unless stated. Detail in `spec.md`.

| Area | Current behaviour | Evidence | Limit |
|---|---|---|---|
| Local storage | One IndexedDB `readover` v2: `items, content, state, thumbs, progress, blobs, handles, outbox`, keyed `sourceId\|path` | `store.js:9-25` | No stores for base text, drafts, index, links, feed candidates |
| Version token | Every adapter already yields an opaque `sha` per file: GitHub blob sha, Dropbox `rev`/`id`, WebDAV ETag (else mtime_size), S3 ETag, local `fs:size:mtime` | `dropbox.js:140`, `webdav.js:44`, `s3.js:171`, `local.js:52` | Good: the provider interface (§5) can reuse it |
| Change detection | Every sync lists **all** files and diffs `sha`; a rename is detected by the same `sha` reappearing | `library.js:127-195` | O(files) per sync on every provider; no change feeds used |
| Content fetch | Lazy per note, 4 parallel for "Download all" | `notes-index.js:57` | One request per note; slow first sync, rate pressure |
| Writes | GitHub via outbox (own commit per entry, unsent edits folded); others write directly | `outbox.js`, `library.js:415-460` | Non-GitHub writes are unconditional; GitHub is conditional on the item's `sha` at queue time |
| Conflicts | File-level: base mismatch → `name (conflict <stamp>).md` copy | `outbox.js:359` | Needs manual merge; no base text kept |
| Index | `entries()` loads every note from IndexedDB, keeps parsed text **and a lower-cased copy**; search is a linear scan; links resolved in memory | `notes-index.js:31-48`, `:227` | Memory ≈ 2× library text; O(n) per query |
| Garden | Recomputed over all notes (signature of every item); cached ≥ 60 s | `garden.js` | O(n) rebuild on any change |
| Feed | `buildQueue` scans all items and states each open | `feed.js` | O(n) per refresh |
| Concurrency | No Web Workers, no Web Locks; outbox `running` flag is per-tab | `grep` (none found) | Two tabs can send the same queued change; heavy work blocks the UI thread |
| Lists | Notes view renders the first 500 rows | `ui/notes.js:559` | Not virtualised |
| Data home | `.readover/{state,seen,progress,prefs}.json`, per-entry newest-timestamp wins, one commit per sync | `sync.js` | Only GitHub/Dropbox/WebDAV can host it |
| Local-only data | The "This device" source lives in browser storage | `library.js:75` | Can be cleared or evicted (esp. iOS); no backup UX beyond a GitHub nudge |

**Keep:** files-as-truth, the single feed, the garden model, adapters, the outbox concept, vendored
libraries, the PWA shell. **Replace behind interfaces:** change detection, merge, index, feed sampler,
concurrency model.

---

## 3. Target architecture overview

```
┌────────────────────────── MAIN THREAD (UI only) ──────────────────────────┐
│ Views: Feed · Shelf · Notes · Reader · Writer · Maps · Settings            │
│ Talks to the engine via a typed message API (§3.1); never touches         │
│ providers, merge, or full-text data directly                              │
└───────────────▲───────────────────────────────────────────────────────────┘
                │ MessagePort / BroadcastChannel (change notifications)
┌───────────────┴─────────────── ENGINE (dedicated Worker) ─────────────────┐
│ Sync engine (§6,7)  Index/search (§8)  Feed sampler (§8.4)  Lineage (§9)  │
│ Merge · outbox · scheduler · parsing · graph queries                      │
└───────┬───────────────────────────────┬───────────────────────────────────┘
        │ Local store (IndexedDB; §4)   │ Provider adapters (§5)
        │ truth / derived / cache       │ GitHub · Dropbox · WebDAV · S3/R2 ·
        │                               │ Local folder · Device
        └───────────────────────────────┘
```

* **One sync leader.** Each tab may start an engine worker, but the right to run sync/outbox is held through
  **Web Locks** (`navigator.locks.request('readover-sync', …)`) **[?]**. Non-leader tabs read the shared
  IndexedDB and receive change notifications. This removes duplicate sends and bounds IndexedDB write
  contention. If Web Locks or Workers are unavailable the engine runs on the main thread with a
  `localStorage` heartbeat lease (degraded mode, documented, not the default).
* **UI reads local only.** Interactive performance is therefore the same on every provider; only sync
  *freshness* differs (§5.3).
* **Everything derived is rebuildable** from truth (§4.2), so index bugs never threaten notes.

### 3.1 Engine API (sketch)

Requests (`id`, `type`, `payload`) with promise responses; events broadcast to all tabs.

| Request | Purpose |
|---|---|
| `notes.list({filter, sort, cursor, limit})` | Paged lists (virtualised views) |
| `notes.get(key)` / `notes.save(key, text, {baseVersion})` | Read/write with conflict contract (§7) |
| `search.query(q, {limit, filters})` | Full-text (§8) |
| `feed.next({filter, n, seed})` | Weighted sample of feed units (§8.4) |
| `graph.neighborhood(id, {depth, cap})` / `graph.lineage(id)` | Maps and stacks (§10) |
| `capture.add(clip)` | Capture pipeline (§9.3) |
| `sync.status()` / `sync.now()` | Plain-language status and manual sync |
| Events: `notes-changed{keys}`, `sync-status`, `index-progress`, `conflict-journal-changed` | |

---

## 4. Data model and identity

### 4.1 Note identity

* **Path identity (today):** `sourceKey|path` **[V]**. Rename/move looks like delete + create unless the same
  `sha` reappears (`library.js:165-186`).
* **Stable id [P]:** a note may carry `id:` in frontmatter. Format `n_<time-ordered base32><random>`
  (≈ 16 chars; collision-resistant, sortable). Purpose: lineage edges, canvas/map references, rename
  tracking, conflict resolution. **Wikilinks keep resolving by title/path** (Obsidian-compatible); ids are
  not used in prose.
* **Lazy assignment (P10):** assigned the first time Readover *saves or derives from* a note, or when a note
  is first the target of a lineage edge. Connecting a vault never mass-rewrites files.
* **Fallback:** where no `id` exists, identity is `sourceKey|path`; the index treats such notes normally.
* **Duplicate ids** (a note file copied): detected by the index. The note whose path matches the id's first
  recorded path keeps it; the other gets a new id on its next save and a lineage edge is *not* inferred.
  Reported in Advanced → Library health.

### 4.2 Store classes

| Class | Contents | Loss handling |
|---|---|---|
| **Truth** | note `content` (working copy), `state` (starred/hidden/seen), `progress`, `drafts`, `outbox`, `sources` config | Backed by providers/data-home where possible; local-only data needs backup UX (§12.3) |
| **Derived** | index postings, link table, parsed-note features, garden fields, feed candidates | Rebuilt from truth; may be dropped on schema change |
| **Cache** | `blobs`, `thumbs`, base snapshots of untouched notes, reading cache (§9.3) | Evictable under quota; re-fetched |

### 4.3 Frontmatter schema (additive; all fields optional)

```yaml
---
id: n_0k3v8m2q7xj4h9ca        # stable id (lazy)
title: On re-reading
date: 2026-11-22 10:57 +0000
tags: [reading, memory]
status: done                    # done|submitted|published rest in the garden (existing)
kind: note                      # capture | note | literature | atomic | moc | insight | source
origin: own                     # own | quoted   (quoted = insights, imported highlights, source records)
derived_from: [n_0j9…, "[[Rough capture]]"]   # lineage: id or wikilink, child → parent only
source: "[[Atomic Habits]]"     # existing convention for insights (book/article)
canonical_url: https://…        # existing
aliases: [rereading]
---
```

* `kind` and `origin` are **new and orthogonal** to the existing garden *stage* (seed→tree, from thoughts and
  connections) **[V garden.js]** and to the existing *type* (= top-level folder) **[V]**. Folders remain for
  the user's organisation; `kind` is never encoded in folders (moves cost commits and break links).
* **Inference for existing content:** with no `kind`/`origin`, the index infers: insight/highlight/import
  per the current heuristics (`insights.isInsightOrHighlight`, `isInbox`) → `origin: quoted`; otherwise
  `origin: own, kind: note`. Inference is derived, never written back unless the user changes it.
* **Garden vocabulary stays** as the product voice (Water, Graft, Prune); the spec's `kind` names are the
  data vocabulary and may be re-skinned in the UI.

### 4.4 Relationships (P7)

| Relationship | Stored on | Derived |
|---|---|---|
| Wikilink / Markdown link / embed | the linking note's body | backlinks |
| Lineage `derived_from` | the **child** | descendants ("promoted to") |
| Source of a quote (`source`, anchor comment) | the quote/insight | "quotes from this source" |
| Graft `## Related` | **both** notes today **[V]** (`app.js:442`) | — |

Today's reciprocal graft writes two files and doubles conflict surface. **Decision D11:** a graft writes the link
on the grafting note only; the other side's "Related" view is derived from backlinks (the reader already shows
"Referenced By" **[V]** `ui/reader.js`). `compose.js` reciprocal citation links (`addRelatedLink`) follow the same
rule. Existing files are not rewritten. Consequence: tools that read only the file (other editors, agents) see
one side of the link; an Advanced "write both sides" option may be added later if wanted.

---

## 5. Provider interface

### 5.1 Contract

Adapters implement one interface and declare capabilities. (Types are written as JSDoc typedefs; see §15.4.)

```js
/** @typedef {{ path: string, version: string, size?: number, mtime?: number }} Entry */
/**
 * @typedef Provider
 * @property {string} id  @property {ProviderCaps} caps
 * @property {(opts:{cursor?:string}) => Promise<{entries:Entry[], removed?:string[], cursor?:string, complete:boolean}>} list
 * @property {(path:string) => Promise<{text?:string, blob?:Blob, version:string}>} read
 * @property {(paths:string[]) => Promise<Map<string,{text:string,version:string}>>} [readMany]   // batch
 * @property {(path:string, body:string|Blob, expect:{version:string|null}) =>
 *            Promise<{version:string}|{conflict:{version:string}}>} write
 * @property {(path:string, expect:{version:string}) => Promise<void|{conflict:true}>} remove
 * @property {(ops:Op[]) => Promise<{versions:Record<string,string>}>} [commit]                // atomic batch
 * @property {(path:string, opts:{limit?:number}) => Promise<HistoryEntry[]>} [history]
 * @property {() => Promise<{ok:boolean, message:string}>} test
 */
/** @typedef {{ changeFeed:boolean, conditionalWrite:boolean, atomicBatch:boolean,
 *             history:boolean, readMany:boolean, rename:boolean, binary:boolean,
 *             listCost:'cheap'|'linear', rateBudget?:{perHour:number} }} ProviderCaps */
```

* **Version tokens are opaque and compared for equality only.** Existing `sha` values map 1:1 **[V]**.
* **Write is conditional by contract.** Where the backend cannot enforce `expect` atomically, the adapter does
  read-compare-write and **sets `caps.conditionalWrite = false`**, and the engine adds the post-write
  verification step in §6.4.
* A **scheduler** per provider enforces concurrency, backoff on 429/5xx, and a request budget (GitHub
  unauthenticated 60/h and authenticated 5000/h **[?]**), shared with the writer UI so interactive reads win.

### 5.2 Capability matrix (to be verified, **[?]** each cell)

| | GitHub | Dropbox | WebDAV | S3 / R2 | Local folder | Device |
|---|---|---|---|---|---|---|
| Efficient change detection | ETag-conditional tree request (304 is free); compare-commits for deltas | cursor + longpoll (`list_folder/continue`) | `sync-collection` REPORT on some servers, else re-list | re-list | re-scan (stat per file) | n/a |
| Conditional write | blob sha on Contents API | `update` mode with `rev` | `If-Match` ETag (server-dependent) | `If-Match`/`If-None-Match` on PutObject (vendor-dependent) | none (single device) | none |
| Atomic multi-file | yes (Git Data API: tree+commit) | no | no | no | no | n/a |
| Server history | unlimited | limited retention (plan-dependent) | server-dependent | only if bucket versioning on | none | none |
| Batch read | GraphQL multi-blob query | per file / zip download | per file | per object | file handles | IndexedDB |
| Cost/limits | rate-limited; large trees truncate | generous but throttled | server-dependent | per-request cost | permission prompts | quota |

**Rules derived from the matrix**
1. History and merge bases **do not rely on provider history** (§7.1).
2. Multi-file operations (rename with link rewrites) use an **intent journal** (§6.3) on providers without
   `atomicBatch`; GitHub uses one commit.
3. Initial import uses the provider's cheapest bulk path (`readMany`, archive download) when `caps` allow, else a
   throttled queue, with a visible progress meter.

### 5.3 What can and cannot be consistent (documented limit)

* **Consistent on every provider:** list/search/feed/read/save latency in the UI, offline behaviour, merge
  semantics, never-lose guarantee.
* **Not consistent, by nature:** how quickly another device's change arrives; first-import duration; history
  depth on the server; atomicity of multi-file changes; reliability of conditional writes.
* Settings show the capability profile in plain language ("Dropbox updates arrive within a minute while the
  app is open"), not raw flags.

### 5.4 Credentials and scopes

Current: GitHub PAT/token, Dropbox OAuth PKCE needing the **user's own app key**, WebDAV basic auth, S3
keys; all plaintext in `localStorage` **[V]** (`readover.sources`). Targets: ship a registered Dropbox app key
for the deployment (PKCE public client) so Dropbox is the easy default **[P]**; keep GitHub/WebDAV/S3 under
Advanced; recommend least-privilege tokens (fine-grained PAT limited to one repo; Dropbox app-folder scope,
already used **[V]**). A Content-Security-Policy and DOMPurify remain the primary defence against token
exfiltration (§13).

### 5.5 GitHub sign-in: measured finding (2026-11-22) and decision status

A throwaway test page (kept **outside the repo**, `~/device-flow-test/index.html`, served from `localhost`)
exercised GitHub's **device flow** from a browser with a real GitHub App client ID and no client secret.

| Check | Result | Basis |
|---|---|---|
| `POST github.com/login/device/code` from the browser | **Blocked by CORS.** `fetch` threw `TypeError: Failed to fetch` in 4 of 4 attempts; a `no-cors` probe to the same URL succeeded, so the server was reachable | **Measured**, one session; page origin was `http://0.0.0.0:8000` (DevTools console confirmation and a `localhost` rerun were suggested but not done) |
| `api.github.com` sends `access-control-allow-origin: *` | Yes | **Measured** with `curl` (`rate_limit` endpoint) |
| Polling `github.com/login/oauth/access_token` | **Not tested** (sign-in never started) | — |
| Refreshing an expiring token **without** a client secret | **Not tested** | — |
| Conditional head check (`If-None-Match` → 304, free of rate limit), Compare API, GraphQL multi-blob read, repo access with a GitHub App user token | **Not tested**; remain **[?]** | — |

**Conclusions the evidence supports**

1. A browser-only PWA **cannot** start GitHub device-flow sign-in. Some server-side component, or token pasting,
   is required for any friendlier GitHub sign-in.
2. Because the device flow needs no client secret, such a component could be a **secret-less relay** that only
   forwards two GitHub URLs and adds CORS headers; a secret-holding exchange function is a separate, heavier
   option. Which is sufficient depends on the untested refresh behaviour (if refresh needs the secret, choose
   between the heavier function and non-expiring user tokens).
3. REST API calls from the browser are permitted by CORS, so the sync design is **not** affected by this
   finding; only sign-in onboarding is.

**Status:** decision **deferred** (D10). Supported GitHub auth stays guided token pasting under Advanced
(fine-grained, single-repo, expiring token recommended). **If revisited:** build a relay (≈30 lines, free-tier
serverless host, no secret), add its URL to the test page, and rerun sign-in, polling, refresh and the §5.5
API checks; update this table with the results before adopting any of them.

---

## 6. Sync engine

### 6.1 Stages per source

1. **Detect:** provider `list({cursor})`. Use `changeFeed` when present, else full list diff (today's
   behaviour). Rename detection by version equality is retained **[V]**.
2. **Plan:** classify each path: unchanged / remote-only change / local-only change / both changed / created /
   deleted / moved.
3. **Fetch:** changed content via `readMany` or throttled `read`; priority = open notes, then recently used,
   then background "complete library".
4. **Integrate:** fast-forward untouched notes; merge notes with local changes (§7).
5. **Push:** outbox flush (§6.3).
6. **Reconcile:** write `base` for every integrated note; update index; emit `notes-changed`.

### 6.2 Triggers

App open; tab visible; after local save (debounced); periodic while open (15 min **[V]** `SYNC_EVERY`);
manual. On iOS, background sync is unavailable **[?]**, so *sync-on-open must be fast*: the leader runs a
cheap change check first and defers bulk work (§14 budget).

### 6.3 Outbox v2 (intent journal)

Entries are **intents**, not file blobs: `put`, `append`, `delete`, `move`, `rename{rewrites[]}`. Each has
`id`, `idempotencyKey`, `baseVersion`, `baseTextRef`, `steps[]` with per-step status, `attempts`, `lastError`.

* **Crash safe:** on startup the leader resumes unfinished steps; steps are idempotent (re-checking versions
  before writing).
* **Batching:** with `atomicBatch`, all ready intents flush as **one commit** (idle debounce 30–60 s **[T]**
  or on leaving the app), cutting history noise and making rename + link rewrites atomic. Without it, steps
  run in dependency order and are resumable.
* **Folding:** unsent edits to the same file fold into one intent **[V]** (`outbox.js:61`).
* **Soft failure:** after N attempts an intent is *parked* and reported in plain language; it never blocks
  later intents on other files.

### 6.4 Post-write verification (when `conditionalWrite` is false)

After writing, read the version back. If the text differs from what was written (someone else wrote in the
gap), treat the result as a remote change and run §7 against the stored base. This turns the unavoidable
race window into a recoverable merge instead of silent loss.

### 6.5 Data home

Keep `.readover/{state,seen,progress,prefs}.json` with per-entry timestamps **[V]**, but run it through the
same engine (one commit on GitHub, per-file elsewhere). Extend hosting beyond GitHub/Dropbox/WebDAV to any
writable provider **[P]**; if none, state stays device-local and the UI says so.

### 6.6 Offline completeness (availability rule)

**After the first sync completes, the full text of every note is downloaded in the background** (notes are small),
so any note is readable and searchable offline on that device. Books, images and other media remain on demand
with a size/eviction budget. Today notes are fetched lazily and the Notes view warns that un-opened notes are
searchable "only by title" **[V]** (`ui/notes.js` coverage line, `notes-index.coverage`). The UI shows
completeness ("1,240 of 1,240 notes available offline") and the sync engine retries the remainder. This is the
single most effective protection against "I can't reach my notes on the go", independent of any service.

---

## 7. Merge: conflicts without humans

### 7.1 Base ("shadow") text

For every note that has local edits or an unsent intent, keep **`base`**: the text at the last synced
`version`. For untouched notes `content` *is* the base (flagged), so storage cost is bounded to notes being
edited. This is provider-independent (P3) and replaces the need for server history.

### 7.2 Structured three-way merge

Inputs: `base`, `local`, `remote`.

1. **Frontmatter** parsed to keys. Per key: if only one side changed → take it; both changed and equal →
   take it; lists (`tags`, `aliases`, `derived_from`) → three-way set merge (add/remove independently);
   scalar conflict → prefer the side with the later **edit time** (local edit time known; remote time from
   provider mtime/commit date, else prefer local) and journal the other (§7.3).
2. **Body segmentation** into **blocks**: heading, paragraph, each list item, blockquote/callout, fenced code
   (atomic), table (atomic), embed/comment lines. Prose is **not** split by line, so hard-wrapped paragraphs do
   not conflict falsely.
3. **Align** `base→local` and `base→remote` with an LCS over block hashes; then run diff3 over the aligned
   sequences. Non-overlapping changes merge silently.
4. **Same-block conflict:** keep the **local** block (the user is at the keyboard) unless the remote edit is
   newer **and** the local block is unchanged from base (then there is no conflict), and **journal** the
   loser (§7.3). Never interleave text from two edits inside one block.
5. **Delete vs edit:** edit wins (the note is kept/restored); the delete is journalled.
6. **Edit vs move/rename:** follow the note by id or by identical base version; apply the edit at the new
   path.
7. **Same path created twice:** keep both; the later-created becomes `name 2.md` (non-destructive).
8. **Binary / books / images:** no merge; whole-file replace by newer version with the other kept as a
   renamed copy.

### 7.3 Conflict journal (silent, bounded)

Losing block/value, its note, time and device are stored in a local `conflicts` store (retention 90 days
**[T]**), shown only in Settings → *Recent changes from other devices* and as a small dismissible chip on the
affected note ("A paragraph also changed on another device — view"). The journal is device-local: the
device that performed the merge is the one the user is using. (Alternative considered: a synced
`.readover/conflicts/` folder — rejected for v1 because not every provider can host it.)

### 7.4 Invariants (property-tested, §15)

* **No silent loss:** every piece of text present in `base`, `local` or `remote` is either in the result or in
  the journal.
* **Determinism:** same `(base, local, remote)` → byte-identical result on every device.
* **Idempotence:** re-running a merge on its own output is a no-op.
* **Bounded retries:** if two devices keep producing different merges, after K rounds **[T]** the engine
  stops pushing and journals (prevents ping-pong).
* **Honest limit:** this is not a CRDT. Two devices merging simultaneously may need one extra round to
  converge; the guarantee is *no loss and eventual agreement in practice*, tested by fuzzing.

---

## 8. Index, search and feed at scale

### 8.1 What is stored (derived, per note)

`{ key, id?, title, aliases, tags, headings[], links[{target, kind, pos}], origin, kind, ownWords, mtimeKnown,
 stage, thoughts, connections, lastTended, highlightCount, version }` plus **postings** (term → note keys with
field and position counts). Parsed text is **not** kept in memory or duplicated; snippets read the note on
demand (fixes the current text + lower-case duplication **[V]**).

### 8.2 Incrementality

* Update on change of a note's `version` only; an update touches that note's postings and link rows.
* **Link resolution is lazy:** unresolved links re-check when a note with a matching title/alias appears.
* **Garden fields** (`stage`, `connections`) use dirty propagation: recompute the changed note and the old and
  new link targets. *Health* stays time-based, computed at read from `lastTended`.
* Rebuild-from-scratch path exists (schema change or corruption) and reports progress; never blocks reading.

### 8.3 Engine choice (gated by §14, **P8**)

| Option | When chosen |
|---|---|
| **A. IndexedDB index** (own postings, or a small vendored pure-JS library) | Default. Meets budgets at the 50k-note benchmark |
| **B. SQLite-WASM with FTS5** in the worker (OPFS pool VFS **[?]** works without special headers; Safari/iOS behaviour **[?]**) | Only if A misses budgets, **or** graph/lineage queries become awkward in A |

The engine API (§3.1) hides this choice from the UI.

### 8.4 Feed sampler

* **Feed units**, not just notes: `note | highlight | book | seed`, each with `{key, unitId, origin, sourceId,
  folder, kind, stage, baseWeight, lastSeen, starred, hidden}`. Highlights are extracted at index time
  (blockquotes, `==marks==`, Highlights sections **[V]** `markdown.extractHighlights`), so the existing
  `highlightMix` becomes a unit-type mix instead of a render-time dice roll.
* **Weights** keep today's semantics **[V]** (`feed.js`, `garden.feedWeight`, `learn.multiplier`) but are
  held in compact typed arrays in the worker, updated incrementally. A refresh is a weighted sample
  (Efraimidis–Spirakis **[V]** `feed.js`) over the **filtered candidate set**, so cost does not grow with
  total library size beyond the filter result.
* **Filters (one feed, D3):** origin, library/storage, folder prefix, kind, growth stage, starred, hidden,
  type (top-level folder). Same filter object powers the Notes view.
* "On this day" and anniversary rules unchanged **[V]**.

### 8.5 Lists

Notes/Shelf lists are **cursor-paged and virtualised** (replace the 500-row cap).

---

## 9. Content model: sources, quotes, lineage, library

### 9.1 Kinds and origin (summary)

| Origin | Kind | Typical content |
|---|---|---|
| own | capture, note, literature, atomic, moc | The user's writing at different maturity |
| quoted | insight, imported highlight | Passages with attribution (existing insights **[V]** `insights.js`) |
| quoted | source | A reference record: title, author, URL, date, archive link; no body text |
| — | book / document | Library files (EPUB, PDF, …) |

### 9.2 Lineage (D2)

* **Promote** creates a **new** note: copies chosen content, sets `kind`, `derived_from: [parent id]`, optional
  link back. The parent is **not modified** (P7, P10). Typical: capture → literature → atomic(s) → moc.
* **Split:** one parent → many children. **Combine:** a `moc` links many notes (and may carry
  `derived_from` several).
* **Refine** edits the same note in place and is *not* lineage (no snapshots in v1, D2).
* **Queries:** ancestors, descendants, siblings via the link table (`kind = derived_from`). "What was this
  thought before it changed" = the ancestor chain, each ancestor a real, readable note.
* Broken edges (parent deleted/renamed without id) show as *unavailable*, never as errors.

### 9.3 Capture and articles (D5)

**Capture pipeline** `capture.add({quote, url?, title?, anchor?, thought?, html?})`:

1. Normalise (`clip.tidyClip` **[V]**). 2. Upsert a **source record** keyed by canonical URL hash (or book
ref). 3. Create the quoted note (insight) with attribution, text-fragment link (`clip.passageUrl` **[V]**),
optional thought and `source:` pointer. 4. Index and show in feed per filters.

**Three weights of article handling**

| Level | What is stored | Synced? | Lifetime |
|---|---|---|---|
| 1. **Reference only** (default) | Source record + quote(s) | yes (notes) | permanent |
| 2. **Read to quote** | Cleaned text in `reading_cache` (`{urlHash, text, title, fetchedAt, size}`) | **no** | LRU + TTL under a visible size cap (default cap to be set by benchmark **[T]**); quotes already saved keep their attribution |
| 3. **Keep** | Explicit action → Markdown note in the Library with a source record | yes | permanent |

* **Platform constraint:** a static PWA cannot fetch arbitrary pages (browser cross-origin rules). Level 2
  therefore captures the *page's own HTML* at the source (bookmarklet, Shortcut, paste). Bare-URL fetching
  needs a user-supplied proxy and is Advanced only (the unused `corsProxyUrl` preference **[V]** is a
  leftover of this).
* **Keep the article tooling:** the orphaned `ui/clip.js`, `articles.js`, Readability and Turndown **[V]**
  are the ingredients for level 2/3; do not delete until this is built or rejected.
* **Capture platform matrix** (verify each **[?]**): bookmarklet (desktop, Android Chrome limited);
  iOS Shortcut via `#clip` URL **[V]**; Android Web Share Target (today text shares become staged notes
  instead of reaching the capture sheet — **bug** relative to intent, fix: route text/URL-only shares to
  `capture.add`, files to staging); paste; open-with for files. iOS PWAs lack Share Target **[?]**.

### 9.4 Snapshots (deferred)

Reserve a `versions` store schema (`{key, version, textRef, at, reason}`) and engine call
`versions.snapshot(key, reason)`, **not populated in v1**. Natural future reasons: before a promote/refine,
before an auto-merge that journals a loss, explicit "save a copy". The conflict journal (§7.3) is the only
history-like store in v1.

### 9.5 Library

Books/documents keep today's model **[V]**; viewers unchanged. Highlights from books remain insights with
anchor comments **[V]**. Library upload gaps to fix: GitHub-hosted books are cache-only today
(`insights.saveBookToVault` has no GitHub branch) — either implement via the Git Data API or declare GitHub
unsuitable as a *books* home in the UI.

---

## 10. Generated views (D4)

* **Relation map:** `graph.neighborhood(id, {depth ≤ 2, cap ≈ 150 nodes [T]})`. Nodes are notes; edges are
  links, embeds and lineage (visually distinct). Layout runs in the worker (deterministic radial or
  force-directed with spatial hashing) and renders as SVG/Canvas with pan/zoom and keyboard focus order.
  Never attempts the whole graph.
* **Lineage timeline/stack:** `graph.lineage(id)` → ancestors above, descendants below, ordered by date; each
  card opens the real note.
* **Entry points:** from a note ("Map", "Where this came from"), from the Observatory.
* **Authored canvas (later):** a `*.canvas` file in the open JSON Canvas format **[?]** with nodes referencing
  note ids/paths; merge per node id (it is a structured file, §6.5). Out of scope until maps prove useful.

---

## 11. Markdown dialect and editor

### 11.1 Dialect ("Readover Markdown")

CommonMark + GFM (tables, strikethrough, autolinks, **task lists**), plus: wikilinks `[[t]]`, `[[t|alias]]`,
`[[t#heading]]`, embeds `![[t]]`, `![[t#^block]]`; callouts `> [!type]+/-`; `==highlight==`; footnotes;
frontmatter; inline `#tags`; **block IDs** `^id` at end of a block; optional math (lazy-loaded vendored
renderer **[?]**).

* **Block IDs** are assigned lazily when a block is referenced, embedded or quoted; they enable block links,
  transclusion, block-level merge anchors and canvas cards. Cost: a visible `^id` suffix in the file.
* **Gaps today [V]:** callouts render as plain blockquotes; task checkboxes are stripped (DOMPurify forbids
  `<input>`); embeds are indexed but not rendered; no footnotes/math.
* **One parse, many consumers:** `parse(note) → {frontmatter, blocks[], headings[], links[], tags[], tasks[],
  highlights[]}` feeds preview, index, garden and merge so they cannot disagree. Rendering stays marked +
  DOMPurify **[V]** with custom extensions.

### 11.2 Editor decision (gate)

Current writer is a plain `<textarea>` **[V]**. For long-form "full Markdown" writing (syntax styling, inline
live preview, correct undo, list continuation, IME, large documents) the recommendation is **CodeMirror 6**,
pre-bundled once into `vendor/` (a build at *vendor time*, not app time) **[P]**.

Acceptance gate (spike S3, §16): passes on iOS Safari, Android Chrome and desktop with: IME composition,
virtual keyboard resize, selection toolbar, 100k-character document typing latency, accessibility basics.
If it fails, the writer spec's textarea plan (v3.0.0) stands. Phase 0 safety fixes are editor-independent.

---

## 12. Product tiers and onboarding

### 12.1 First run (non-technical, D6)

1. "Where should your notes live?" → **This device** or **Dropbox** (shipped app key) — two big choices;
   GitHub is offered under "Other options" with guided token pasting until D10 is revisited (§5.5);
   "Other options" opens Advanced (GitHub, WebDAV, S3/R2, local folder).
2. Optional: pick a local **folder** where supported (real files) vs browser storage; explain consequences in
   one sentence.
3. Sample note and one-tap "capture a quote" tutorial. No tokens, no jargon.

### 12.2 Settings tiers

| Level | Contains |
|---|---|
| Everyday | Theme, reading appearance, feed filters, backup/export, "Your notes are safe/syncing" status |
| Advanced | Providers beyond the defaults, data home, folder roles (notes/books/attachments/highlights), CORS proxy, feed learning, diagnostics, library health, conflict journal |

### 12.3 Data safety for local-only users

Browser storage can be cleared or evicted, especially on iOS **[?]** (installed PWAs have different rules
**[?]**). Required: `navigator.storage.persist()` request **[V]** already attempted; a visible *storage safe /
at risk* indicator; **periodic backup prompts** (export zip **[V]** `lib/zip.js`; later: to a connected
provider); a Library-health warning if notes exist only in browser storage for > N days **[T]** (replaces
today's GitHub-only nudge, `ui/setup.js shouldNudge` **[V]**).

### 12.4 Plain-language status

One line: *All changes saved · Syncing · Saved on this device, will sync when online · Needs attention
(reason, fix)*. Error taxonomy maps adapter errors to actions (reconnect, free space, try later).

---

## 13. Security and privacy

* Tokens are plaintext in `localStorage` **[V]**. Browser-only apps cannot protect against code running in the
  page; the defences are (a) **sanitised rendering** **[V]**, (b) a **Content-Security-Policy** **[V]**
  (`index.html` meta; inline boot code lives in `src/boot.js`; book iframes additionally receive
  `script-src 'none'` and have scripts/handlers stripped by `src/viewers/book-security.js`, RO-96),
  (c) least-privilege scopes (§5.4), (d) never logging tokens.
* **GitHub sign-in:** no browser-only sign-in is available (§5.5); any relay/function added later must hold no
  token state, forward only fixed GitHub URLs, restrict requests to the app's origin, and never log tokens.
* No telemetry. Diagnostics/support exports redact credentials.
* Service worker and vendor integrity: vendored versions pinned in folder names **[V]**.
* E2E encryption is a non-goal (P6).

---

## 14. Performance budgets and benchmark plan (P8)

### 14.1 Targets **[T]** (proposals; adjust after measuring)

| Metric | Target at 50k notes (avg 3 KB; 10% > 20 KB) on a mid-range phone |
|---|---|
| Cold start → first feed card visible | ≤ 1.5 s from a warm install |
| `feed.next` refresh | ≤ 100 ms |
| `search.query` p95 | ≤ 150 ms |
| Save → index updated | ≤ 50 ms (worker) |
| Open a 100 KB note in the writer | typing latency p95 ≤ 50 ms |
| Memory (JS heap) | stays under a stated cap, not proportional to library size |
| Sync-on-open change check | ≤ 2 s on cheap-change providers, ≤ 10 s on list-diff providers |
| UI long tasks | no task > 50 ms on the main thread during sync/index |

### 14.2 Benchmark harness

Dataset generator (notes count/size distribution, link density, highlight density, tags, unicode content),
runs in Node for engine pieces and in real browsers for end-to-end. Devices: mid-range Android, iPhone,
Chromebook, desktop. Output feeds the §8.3 decision and the budgets above. Implemented first (Stage 1).

---

## 15. Verification strategy (P9)

1. **Merge property/fuzz tests (pure Node, no DOM):** random edit sequences on 2–3 replicas; assert §7.4
   invariants (no silent loss, determinism, idempotence, bounded retries); regression corpus of real merge
   cases.
2. **Provider conformance suite:** an in-memory fake provider configurable to each capability profile
   (GitHub-like, Dropbox-like, WebDAV-like, S3-like, local); the same sync scenarios run against every
   profile; real adapters run the suite against sandbox accounts in a manual/CI-optional job.
3. **Outbox crash-recovery tests:** kill between steps; resume yields identical final state.
4. **Types:** JSDoc typedefs for provider, store records, outbox intents, engine messages and the
   frontmatter schema, checked by `tsc --checkJs` in dev/CI only (runtime stays plain JS). Optional, decided
   after the benchmark.
5. **Migration tests:** fixtures of IndexedDB v2 and v3 databases upgrade to the target schema without data
   loss, tested in Node with a fake IndexedDB and in a real browser.
6. **Real-browser tier** (dev-only dependency; owner decision pending): worker, locks, IME, layout, iOS-like
   storage behaviour.
7. **Doc drift check:** a script asserts that every `[V]` file reference in this document still exists and
   matches the quoted symbol/line range loosely.

---

## 16. Rollout: build by replacement

Each stage is independently shippable with a rollback path; user data is never rewritten without a backup
export prompt on the first stage that changes schema.

| Stage | Deliverable | Exit criteria |
|---|---|---|
| **0** | Writer safety patch (writer spec Phase 0): close guard, save lock, drafts store (IDB v3), baseline check, undo-safe inserts | Phase 0 acceptance tests; real-browser smoke |
| **1** | **Benchmark harness** + provider interface adapters over today's code (no behaviour change) + type contracts | Harness produces baseline numbers; conformance suite green on current adapters |
| **2** | **Base store + structured merge** behind a flag; conflict journal; replaces conflict copies | Fuzz suite green; dogfooded on two devices for 2+ weeks with zero lost text |
| **3** | **Engine worker + Web Locks leader + outbox v2** | No duplicate sends across tabs; UI long-task budget met during sync |
| **4** | **Incremental index/search** (option A, B if gated) + virtualised lists | §14 targets met at 50k notes |
| **5** | **Feed sampler + feed units** | Refresh ≤ 100 ms; same distribution as today within tolerance (statistical test) |
| **6** | **Stable ids, `kind/origin`, lineage, Promote** | Lazy-assignment never rewrites untouched notes; duplicate-id handling tested |
| **7** | **Markdown dialect + parser + editor (CM6 per gate)**, writer docking | Spike S3 pass; writer spec milestones |
| **8** | **Relation map and lineage timeline** | Neighbourhood render < 500 ms for 150 nodes [T] |
| **9** | **Capture overhaul:** source records, Android share routing fix, reading cache (levels 1–3) | Capture matrix verified per platform |
| **10** | Onboarding/Advanced split, backup UX, plain-language status | Usability pass with a non-technical tester |
| **11** | **Distribution readiness** (§19): template repo, licence + notices, subpath/origin tests, user-controlled updates, store packaging spike | A fresh fork publishes and works from a subpath; store-package builds installable on a test device |
| Later | Authored canvas; snapshots; additional providers (Drive/OneDrive) | — |

**Decision gate at end of Stage 2:** if the provider interface or the merge integration cost more than 2× its
estimate, or Stage 1 shows the IndexedDB index cannot meet budgets without touching most modules, reassess
a deeper rewrite (cost framing delivered in discussion; D9).

**Spikes (run early, before dependent stages):** S1 provider conformance on two real providers · S2 merge
fuzzing · S3 CodeMirror on mobile · S4 Foliate docking/hide-show layout · S5 SQLite-WASM viability (only if
Stage 1 fails budgets) · S6 Web Locks + worker on iOS Safari.

---

## 17. Risks and limits (stated plainly)

| Risk / limit | Mitigation / statement |
|---|---|
| iOS storage eviction and no background sync **[?]** | Backup UX, installed-PWA guidance, sync-on-open design |
| Non-atomic multi-file changes on most providers | Intent journal + idempotent steps; documented |
| Three-way merge is not a CRDT | Property tests, bounded retries, journal; documented eventual-agreement limit |
| Provider API facts are unverified **[?]** | S1 verifies each before adoption; capability table updated |
| Performance targets are guesses **[T]** | Benchmark first; budgets revised from data |
| Lazy `id`s create two classes of note | Index handles both; never required for core features |
| GitHub onboarding stays technical (token pasting) until D10 is revisited | Dropbox/This device are the first-run defaults; guided token wizard; revisit with a relay if GitHub is the target for non-technical users |
| Scope is large | Stages are independent; Stage 0–2 deliver most of the user-visible reliability |
| Agent-written specs drift (`spec.md` had ~15 errors) | §15.7 drift check and contract tests |

---

## 18. Open questions for the owner

1. ~~Reciprocal graft~~ — **resolved, D11.**
2. **Stage naming:** keep `kind` vocabulary (capture/literature/atomic/moc) or choose user-facing names in
   the garden voice?
3. **Dropbox shipped key:** are you comfortable registering a Dropbox app and shipping its public key?
4. **GitHub books:** implement book upload to GitHub, or declare GitHub unsuitable as a books home?
5. **Conflict journal retention and surfacing:** is a quiet chip + Settings list enough?
6. **Types:** adopt JSDoc + `tsc --checkJs` now, or after the benchmark?
7. **Real-browser test tier:** acceptable dev-only dependency?
8. **Authored canvas / snapshots:** confirm both stay "later".
9. **GitHub sign-in (D10):** when you are ready, choose between token pasting only, a secret-less relay, or a
   secret-holding function, after the re-test described in §5.5.
10. ~~Licence~~ — **resolved, D14 (Apache-2.0, DCO, trademark policy).** New follow-ups: who is the legal holder of
    the name/icon; which funding platform(s); is Apple App Store listing worth a feasibility spike?
11. **Store strategy (§19.3):** hosted-origin wrapper (simple, but makes a public domain) versus bundled assets
    (no hosting, store-review delay per update, separate local data from the web copy)?

---

## 19. Distribution and deployment

### 19.1 Principles (D12, D13)

* **The owner's domain is a private instance.** It cannot be made technically private (a static site is public by
  nature; private GitHub Pages needs a paid plan **[?]**), so it is made *unadvertised and unsupported*: a
  `noindex` robots meta tag (none exists today **[V]**), no links to it from docs, and a one-line notice in the app
  when `location.hostname` equals the canonical host ("This is a personal copy; run your own — see …").
* **Everyone else runs their own copy or a store build.** No shared hosting, no shared services (R1–R3).
* **The build is origin-agnostic.** The same files must work (a) at a domain root, (b) under a subpath such as
  `user.github.io/readover/`, (c) bundled inside a store wrapper. Evidence so far: `index.html` contains no
  absolute `/…` URLs **[V]**; manifest `id`, `start_url`, `scope` are all `./` **[V]**; service-worker lists use
  `./…` **[V]**; OAuth redirect URIs are computed from `location` **[V]** (`dropbox.js`, `settings.js`). Not yet
  tested under a subpath or a wrapper origin.

### 19.2 Origin is identity (consequences to design for)

* IndexedDB, `localStorage`, the service worker, the installed app and OAuth redirect URIs are all **per origin**.
  Changing address strands local-only data and breaks registered redirect URIs.
* A **lapsed domain** can be re-registered by someone else and made to serve code into installed copies (and
  their stored tokens). Mitigations: registrar auto-renew, multi-year registration, registrar lock, a calendar
  reminder; the same applies to a renamed/deleted GitHub account for `github.io` hosts.
* **Origin migration flow (required for any address change, incl. store wrappers):**
  *Settings → Advanced → Move to another copy*: exports a backup (notes zip **[V]** `lib/zip.js` + settings JSON
  **without secrets**), and on the new copy *Import* restores it; users with a cloud/GitHub source simply
  reconnect (credentials are re-entered). Stable note ids (§4.1) keep lineage intact across the move.

### 19.3 Channels

| Channel | How it works | Hosting needed | Updates | Local data shared with web? | Notes |
|---|---|---|---|---|---|
| **Self-hosted copy** (GitHub template) | User creates a repo from the template, enables Pages (or any static host) | User's own, free | User pulls releases (§19.5) | n/a (their origin) | Zero-build makes this a few clicks |
| **Google Play** | (a) *TWA* loading a hosted PWA, or (b) a wrapper (e.g. Capacitor) with **bundled** assets | (a) a public origin; (b) none | (a) instant; (b) store review per release | (b) No (own origin) | (a) would make the owner's domain public infrastructure, contradicting D13; prefer (b) |
| **Microsoft Store** | PWA packaged as MSIX; may load a hosted URL or bundle assets **[?]** | as above | as above | As above | Verify packaging options before choosing |
| **GitHub Releases + Obtainium** | Signed APK (and a web zip) attached to each tagged release; Obtainium tracks the releases | None | User-initiated via Obtainium | No (own origin/key) | Free; requires a **stable Android signing key** |
| **F-Droid** | F-Droid builds the Android wrapper from the tagged source, using in-repo store metadata | None | F-Droid cycle (days) | No; F-Droid re-signs with its own key unless the build is reproducible **[?]** | Needs an OSI licence (D14) and no proprietary dependencies; may carry a non-free-network anti-feature for GitHub/Dropbox **[?]** |
| **Apple App Store** (token price) | Wrapper app with bundled assets | None | Store review | No | Paid developer programme **[?]**; thin web wrappers can be rejected for lacking native functionality **[?]**; feasibility to be confirmed by a spike, not promised |
| Owner's own instance | The current domain | Owner | Immediate | — | Private, unadvertised |

**Cross-channel note:** builds distributed through different channels are signed with different keys, so a user cannot
upgrade from one channel's build to another's; the move flow (§19.2) is the supported way to switch.

**Recommendation [P]:** plan for **bundled-asset wrappers** for the stores so no one depends on the owner's origin,
keeping the web files identical. Cost: separate local data per wrapper (people rely on provider sync or the move
flow), a store review per update, and some browser features differ in wrappers (service worker, share target,
file handlers: verify per wrapper **[?]**). iOS App Store is out of scope for now (paid programme **[?]**; PWA via
Safari remains).

### 19.4 Template repository and deployment plan

1. **Template repo** (`readover-template`, marked as a GitHub template): the app files only (no owner config,
   no domain `CNAME`, no personal data). Pages deploys from the branch root (no build, no Actions required).
2. **Instance config** (optional) `config.json` read at boot with defaults when absent: instance name, optional
   Dropbox app key, optional relay URL (D12), and update-check repo. Keeps forks from editing code.
3. **Quick start (target ≤ 5 steps):** use template → enable Pages → open the URL → "Install" → pick storage.
   Documented in the README with screenshots; an `UPGRADING.md` per release.
4. **Custom domain** is optional and documented with the §19.2 warnings.
5. **Subpath test:** a CI/dev job serves the app under `/some/sub/path/` and runs the cold-boot and PWA checks.
6. **Update awareness without a service:** the app may check the public release feed of the *template* repo
   (`api.github.com/repos/<owner>/<repo>/releases/latest`, unauthenticated, browser CORS allowed **[V]** for the
   REST API) and show "A newer version of Readover is available — update your copy"; fully optional and
   configurable off.

### 19.5 Release management

* **Semantic versions, git tags, changelog**, and a SHA-256 manifest of shipped files in each release note
  (the zero-build advantage: anyone can diff deployed files against the tag).
* **Channels:** `stable` (template default) and `beta` (a second copy/folder or branch published separately).
* **User-controlled updates (replaces today's behaviour [V]):** today the service worker calls `skipWaiting()`
  on install and the page reloads on `controllerchange`, even mid-reading (`sw.js:96`, `app.js`). Target: new
  version waits; a small banner offers "Update now" and otherwise applies on the next cold launch; never reload
  while the writer is dirty or a reader is open; keep the previous shell cache until the new one is active so
  an update can be rolled back by shipping the previous tag.
* **Version visibility:** version + commit shown in Settings, included in diagnostics output.

### 19.6 Publishing-path security checklist (the owner's biggest exposure)

An update runs inside every user's origin with their tokens; the publishing path is therefore critical.

* Two-factor / passkeys on: GitHub, domain registrar, Cloudflare (if used), Google Play, Microsoft Partner Center;
  recovery codes stored offline.
* GitHub: branch protection on the default branch, required pull requests even for a sole owner, signed commits
  and tags, no write-scoped tokens in CI, Actions disabled unless needed.
* No third-party scripts at runtime **[V]**; Content-Security-Policy in `index.html` (§13) **[V]**; vendored
  libraries pinned by version in folder names **[V]**; a manual/automated advisory check of vendored libraries
  each release.
* Registrar lock, DNSSEC and CAA records for the domain; certificates managed by the host.
* **Bus factor:** a GitHub *organisation* owner plus a second trusted owner/recovery contact; documented
  procedure to publish a revert release within minutes.
* Optional kill-switch notice: a static `status.json` in the same repo that the app may read to show an urgent
  banner ("update immediately"); no service involved, off by default.

### 19.7 Licence, notices and policies (blocking for a public template or store listing)

* **Licence of Readover itself (D14): Apache-2.0.** Today the repo has no `LICENSE` and `spec.md` says
  "Private / Proprietary" **[V]**; both change at Stage 11 (do not publish or list in any store before then).
  Required files: `LICENSE` (the unmodified Apache-2.0 text), `NOTICE` (required by Apache-2.0 §4(d) to be
  carried by redistributors; names the project, copyright holder and year, and lists third-party notices),
  and an `SPDX-License-Identifier: Apache-2.0` header recommended on each source file. Apache-2.0 is compatible
  with every vendored licence listed below; for DOMPurify (dual-licensed) the Apache-2.0 option is selected.
* **Contributions: DCO, not a CLA.** Contributors certify the Developer Certificate of Origin by signing off each
  commit (`git commit -s`, a `Signed-off-by:` trailer). `CONTRIBUTING.md` explains it. Enforcement is a minimal
  read-only workflow that checks for the trailer (`permissions: contents: read`, no secrets, no third-party
  services); this is the one permitted use of Actions under §19.6. Consequences accepted: no relicensing without
  every contributor's consent, and no contributor paperwork. Apache-2.0 permits the owner to ship the same code in
  paid stores.
* **Trademark policy (`TRADEMARK.md`).** Apache-2.0 §6 already grants no trademark rights; the policy states the
  intent. Proposed rules **[P]**: the name "Readover" and the icon/logo are reserved to the project;
  (a) unmodified copies, including a user's own self-hosted copy from the template, may use the name;
  (b) modified distributions and forks must use a different name and icon and must not imply endorsement;
  (c) accurate descriptive references (articles, reviews, "compatible with Readover") are allowed;
  (d) store listings of third-party builds must not use the name or icon. Brand assets (icon files) carry their own
  licence statement separate from the code (default: all rights reserved except as the policy allows). Registering
  the mark is optional and costs money **[?]**; unregistered use still gives some protection. Decide the legal
  holder (the owner personally unless an organisation is created).
* **Funding:** `.github/FUNDING.yml` pointing at the owner's chosen platform(s); donations are optional and
  nothing depends on them (R2). Paid store listings are a convenience for the same free, open code; other people
  may publish builds under a different name. Local tax/reporting rules apply to income **[?]**.
* **Project files to add (Stage 11):** `LICENSE`, `NOTICE`, `CONTRIBUTING.md` (DCO), `TRADEMARK.md`,
  `SECURITY.md` (private vulnerability reporting through GitHub's advisory feature), `CODE_OF_CONDUCT.md`,
  issue/PR templates, and `fastlane/metadata/android` store text for F-Droid.
* **Signing keys are critical secrets.** The Android release keystore (for GitHub/Obtainium builds) must be
  generated once, backed up in at least two offline places with its passphrase, and never committed. Loss means
  existing users cannot update in place. Play uses its own app-signing key arrangement **[?]**.
* **Third-party notices:** four of eight vendored libraries have **no licence file** in `vendor/`
  (dompurify, marked, pdfjs, literata) **[V]**. Add the licence texts and a top-level `NOTICE`/third-party list
  (`vendor/README.md` already tabulates licences **[V]**: MPL-2.0 or Apache-2.0 for DOMPurify, Apache-2.0 PDF.js,
  OFL-1.1 Literata, MIT foliate-js/marked, etc.). Store reviews and licence terms expect them in the shipped package.
* **Privacy policy:** a short static page (stores require a URL **[?]**): the app collects no data; notes and
  credentials stay on the device or go directly to the user's chosen provider; third-party providers' terms
  apply. Hosting it is a static file, not a service, but it must live at a stable URL.
* **No warranty / data-loss disclaimer** and a backup recommendation in the README and first-run flow.
* GitHub Pages terms discourage using it for a commercial service **[?]**; revisit if monetisation is ever planned.

### 19.8 Store readiness checklist

Manifest: stable `id`, name/short_name, `categories` **[V]**, maskable and standard icons **[V]**, **screenshots
(missing today [V])**, shortcuts **[V]**, `display_override` **[V]**. Technical: runs from a non-root path and a
non-DNS origin (wrapper), works offline after first run, no absolute origin assumptions, OAuth redirect URIs
registered per origin (web, template instances, wrapper origins), share-target/file-handler behaviour verified
per wrapper. Store process **[?]**: Google Play developer account (one-time fee), data-safety form, privacy
URL, target-API requirements, and possibly a **closed-testing period with a minimum number of testers before
production for new personal accounts**; Microsoft Partner Center account (one-time fee), age/ratings
questionnaires. Verify every item against current store policy before scheduling the release.

### 19.9 Exit criteria for Stage 11

A fork created from the template publishes and passes the cold-boot/PWA checks from a **subpath**; a
signed, tagged release with SHA-256 manifest exists; `LICENSE` (Apache-2.0), `NOTICE` with all third-party licence texts, `CONTRIBUTING.md` (DCO) with a working sign-off check, `TRADEMARK.md`, `SECURITY.md` and the privacy page are present, and the release signing key is backed up in two places;
origin-migration export/import round-trips on two different origins; an Android test build (bundled
wrapper) installs, works offline and completes a provider connection; the store checklist has no unchecked
blocking item.

---

## Appendix A — Verified code references used in this document

`store.js:9-25` schema · `library.js:127-195` sync/diff/rename · `library.js:415-460` write routing ·
`outbox.js:61,359` queue/folding/conflict copy · `notes-index.js:31-57,227` entries/search/download ·
`garden.js` stage/health/feedWeight · `feed.js` buildQueue/weights · `ui/notes.js:559` row cap ·
`sync.js` data home · `dropbox.js:140`, `webdav.js:44`, `s3.js:171`, `local.js:52` version tokens ·
`insights.js` insight format · `markdown.js:54` DOMPurify config · `clip.js` clip/passage URL ·
`ui/clip.js`, `articles.js` orphaned · absence of `Worker`/`navigator.locks` (grep, no matches) ·
GitHub device-flow test result (§5.5): test page outside the repo, raw redacted result recorded in the
owner's session on 2026-11-22.

## Appendix B — Glossary

*Truth/derived/cache*: store classes (§4.2). *Base/shadow*: last-synced text used as the merge ancestor.
*Intent*: a queued high-level change in the outbox. *Lineage*: `derived_from` ancestry between notes.
*Origin*: own vs quoted. *Kind*: maturity/role of a note. *Stage/health*: existing garden growth and tending
states (orthogonal to kind). *Unit*: one feedable item (note, highlight, book, seed).
