# 0017 · Trunk-based parallel work with claims

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Several developers and AI sessions work at once, often without talking.

## Decision

Everyone commits to `main`. Task cards in `docs/milestones/`; a claim is a file in `work/claims/` committed and pushed before
work starts; done records in `work/done/`; notes for questions. A pre-push hook runs the card's checks. Status is derived, never
written in the cards.

## Consequences

- No branch merges; small commits, pushed at least hourly.
- Two people on one card is prevented by the push of the claim, not by trust.
- A remote is required before a second person starts (docs/project/collaboration.md#the-remote).
