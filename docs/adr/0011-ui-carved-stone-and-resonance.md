# 0011 · The interface: carved stone and resonance

- Status: accepted (2026-12-24), amended 2026-12-26 by 0026 (the Shattered Ink look) · Supersedes: — · Superseded by: —

## Context

The interface must read on a phone at a glance during a fight, and belong to the builders' world: ancient, epic, not grim.

## Decision

Panels are dark warm basalt with fine pale-gold lines, like tablets of the builders; titles in carved capitals (Cinzel),
text in a plain humanist face (Nunito Sans). One teal glow, the colossus's energy, marks the action of a screen. Colour means
the same everywhere (docs/game/11-art-direction.md#the-colour-language): heal green, ember warnings, Hollow violet, discovery
cyan, relic gold. Tokens in `ui/kit/tokens.css` are the only colours.

## Consequences

- The world and the colossus stay the picture; panels sit at the edges and the bottom third stays for thumbs.
- Warnings never use the action's teal, and the action never uses a warning's colour.
- A colour-blind setting adds patterns to warnings (M5.B2).
