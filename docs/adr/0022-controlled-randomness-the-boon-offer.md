# 0022 · Controlled randomness: the boon offer

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

A choice of three from random boons can repeat itself, miss what a build needs, or offer nothing for the colossus.

## Decision

The offer is drawn from `rng.fork('offer:<n>')`: weights by rarity, never two of one tag, at least one for each target
(Wayfarer and colossus) when both have any left, ranks before new boons when the build has few, and boons that need a structure
only when the colossus carries it. The choice is a frame, so a replay asks nothing.

## Consequences

- Every offer is reproducible and testable over thousands of draws.
- The offer's rules are in one place (M4.A1) and tuned by data.
