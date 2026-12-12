# 0017 Images go to GitHub, books go to other storage

2026-12-12 · Tope · Card: none (Tope, in conversation)
Replaces: none · Replaced by: none

## Context
Record 0002 ruled out GitHub for book files and left open where books and images go. A comparison by job was made the same day. The choice is for Readover users in general, whose libraries vary in size.

## Decision
Notes and compressed images go to GitHub, with images beside the notes. Book files go to Dropbox, WebDAV or S3/R2.

## Consequences
- The comparison suggested Dropbox to start with, S3/R2 for a large collection, and WebDAV for people who run their own server.
- Image uploads to GitHub must be fixed first (RO-118).
- Large book libraries depend on complete listings on WebDAV and S3/R2 (RO-122, RO-123).
- This settles what 0002 left open.
