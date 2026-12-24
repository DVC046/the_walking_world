# 0010 · Touch, mouse and keyboard from day one; two thumbs at most

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept's mobile layout is a stick on the left and three skill buttons on the right. The director wants desktop to be
as good. A game that needs fingers on two controls of one hand, or a gesture of two fingers, loses phone players.

## Decision

Touch: a floating stick under the left thumb, three skill buttons and a contextual interact button under the right; attacks
are automatic; Guardian's Mark is a tap (auto-aimed) or a drag from its button (aimed). Keyboard (WASD and arrows by key code;
Space, Q, E, F) and mouse (aim at the cursor, right button for dash, as docs/game/14-controls.md has it) are equal from the first card. No hover-only, no
two-finger gestures, nothing that needs both thumbs on one control.

## Consequences

- Every card that adds a control adds all three devices and an e2e.
- Auto-aim makes every skill playable with the right thumb alone while the left thumb moves.
- Button size and position, left-handed layout and auto-aim are settings (M5.C2).
