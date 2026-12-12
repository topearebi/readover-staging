# 0002 Book files are not stored in GitHub

2026-12-12 · Tope · Card: RO-03

## Context
Settings offers GitHub as the books library, but nothing is uploaded and a refresh erases the book. GitHub also refuses files over 100 MiB.

## Decision
Book files are not stored in GitHub, and Settings does not offer it for books. Notes in GitHub is the working assumption.

## Consequences
- A user with only GitHub keeps books on the device.
- RO-119 makes the change and stops the loss.
- Where books and images should be stored instead is still open.
