# 0001 Ship a shared Dropbox app key

2026-12-12 · Tope · Card: RO-01

## Context
Signing in to Dropbox needs an app key. Today each user creates their own, which non-technical users are unlikely to do.

## Decision
Readover ships one shared key. Users can still enter their own. The key is registered when work for the public release starts.

## Consequences
- Sign-in with the shared key works only on web addresses registered in the Dropbox app. Self-hosted copies need their own key.
- Tope owns the Dropbox app listing. Dropbox limits how many users a new app can link until it is approved for production.
- Nothing is registered yet.
