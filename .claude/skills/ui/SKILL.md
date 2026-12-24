---
name: ui
description: Build or change The Walking World interface — screens, HUD pieces, panels, menus — with the UI kit (tokens, Panel, Button, Meter, slots, cards), text keys, touch and mouse and keyboard, the four layouts, accessibility and the gallery. Use for "make the settings screen", "the boon cards", "the results screen", "the HUD needs …", "it looks wrong on a phone".
---

# Interface work

Design: docs/game/13-ui-ux.md. Decisions: docs/adr/0008-layouts-by-screen-class.md, docs/adr/0011-ui-membrane-and-abyss.md. Code: `apps/client/src/ui/` (docs/systems/client.md).

## Steps

1. Sketch it for the upright phone first (controls in the bottom 40 %), then sideways, tablet and desktop: an
   arrangement for each, not a stretched one. The colossus and the field are the picture; one teal resonance action per screen.
2. Build from the kit (`ui/kit/kit.tsx`); add a kit piece only if no existing one fits, with its
   styles in `kit.css` using tokens only (`ui/kit/tokens.css`). Presentational components: state
   comes from stores and props.
3. Text: keys in `packages/game-data/locales/en/ui.json`; `t('ui.…')`; aria labels translated too.
4. Input: touch (targets ≥ 44 px, no hover-only, no long press as the only way), mouse and keyboard (focus order,
   Escape goes back).
5. Accessibility: text-size scaling, reduced motion, contrast, no meaning by color alone.
6. Add it to the gallery (`ui/screens/Gallery.tsx`) with sample data, and to an e2e spec that
   screenshots it on every project and in `?lang=qps`.
7. Verify: `pnpm e2e ui-gallery --all` (or the screen's spec); read the phone's, the sideways and the desktop's
   screenshot.

## Rules

- Logical CSS properties only (`inline-start`, `block-end`): right-to-left mirrors for free.
- No literal player text in JSX (a source-rule test fails on it).
- Layouts survive +40% text; nothing clips in the pseudo-locale.
- Meaning colours keep their meaning (docs/game/11-art-direction.md#the-colour-language).
