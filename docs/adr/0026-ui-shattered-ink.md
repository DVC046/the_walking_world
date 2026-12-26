# 0026 · The interface: Shattered Ink

- Status: accepted (2026-12-26, the director) · Amends: 0011 · Superseded by: —

## Context

The kit of ADR 0011 (basalt panels, fine gold lines) reads well but is plain: it could belong to any dark fantasy game.
The world is the Shattered Expanse, its ground is ash, the colossus carries crystals and Worldroots. The director's study
(https://claude.ai/artifact/HUMAWbnYKGTHFxTg2supjt) laid a brush layer over the running game, before and after, on the
phone and the desktop, and the director adopted it.

## Decision

The kit is painted in **Shattered Ink**, over 0011's structure (its fonts, tokens and colour meaning stay):

- **Ink is ash:** panels on a dark ink wash with torn edges; buttons and tabs on a dry ash stroke.
- **Metal is the builders' pale gilt:** dry-brush rules under headings and buttons, rings round round buttons and ranks.
- **Light is teal resonance:** the primary action on a wide teal stroke, the chosen and the focus glow teal. Teal is the
  primary; gilt never is.
- **Two motifs of the world:** Worldroot veins along headings and from panel corners; crystal shards breaking off a stroke:
  teal (the colossus), gold (discoveries), violet (the Hollow), ember.
- **Loud in menus, quiet in play:** the title, menus and story take the full brushwork; the HUD only ink behind its sides,
  meters with dry ends and gilt rings, so the warnings stay the loudest thing on screen.
- **Made from code:** a seeded brush (`tools/inkbrush`) draws the masks and washes, written as small WebP and committed
  with their recipe, like the models of ADR 0005.

## Consequences

- The textures stay out of the first load (performance.md#the-first-load): they come after the title has drawn, and every
  piece reads plainly until they have.
- Strokes are masks tinted by tokens, so colour still comes only from `tokens.css`; large text, reduced motion and the
  colour-blind patterns work unchanged.
- Shards and roots stay decoration: never a target, never under a thumb's bottom third, never over a line of text.
