# 0008 · Layouts by screen class

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The game must look good on an upright phone and on a desktop alike, and also sideways and on tablets. An isometric action
game shows less world on an upright phone.

## Decision

Four layouts from the window's size and pointer: column (upright phone), sideways (a phone on its side), docked (tablet),
wide (desktop). Each screen declares its arrangement per layout; the camera's framing and the HUD follow the class (ADR 0024).
e2e runs on all of them.

## Consequences

- No screen is "mobile later": each card proves its screen on phone and desktop screenshots.
- The upright phone is the reference; its camera sees less width and more depth, and the HUD keeps the bottom third for thumbs.
- 360 × 640 is the smallest screen we support.
