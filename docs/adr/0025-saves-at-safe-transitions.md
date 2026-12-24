# 0025 · Saves at safe transitions

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept asks that a closed app resumes a long expedition from a safe point, without replaying it. Saving mid-fight would
need the whole world state and invites save-scumming.

## Decision

A journey is saved between maps: the state that crosses a transition (the Wayfarer's health, the colossus's vitality and
zones, boons, carried relics, materials found, the next map's seed). Closing during a map resumes at its start with that state.
The host keeps one journey in progress.

## Consequences

- A save is a few hundred bytes and migrates with the profile.
- A map is 3–5 minutes, so at most one map is lost to an interruption.
- A quick journey (one map) is never resumed; it simply ends.
