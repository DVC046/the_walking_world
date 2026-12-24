# 0018 · Context budgets are tests

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

AI sessions pay for every byte they read; docs that grow without limit make every session slower and worse.

## Decision

Docs have byte budgets checked by a test (docs/project/context-budgets.md); cards have read sets; CLAUDE.md imports only
status, roadmap and the overview.

## Consequences

- Write each fact once, link the rest.
- A doc over budget is split, not excused.
