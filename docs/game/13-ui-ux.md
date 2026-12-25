# 13 · UI and UX

**Carved stone and resonance** (ADR 0011): basalt panels with pale-gold lines, teal resonance for what is active,
Cinzel for titles, Nunito Sans for everything else. Every piece lives in the kit (`apps/client/src/ui/kit`), shows in
`/?gallery`, and takes colours only from `tokens.css`. One build adapts to four layouts (ADR 0008): **column** (upright
phone, the reference), **sideways** (a phone on its side), **docked** (tablet, small window), **wide** (desktop).

## Screens

| Screen | What | From |
| ------ | ---- | ---- |
| Title | The colossus walking across the ash; Begin the journey (the first time; then Journeys, or Continue when one waits) · Sanctuary · Living Archive · Settings | M0 (skeleton), M1.C4 |
| Journey hub | Quick journey (a map) or expedition; resume a saved expedition | M4.D2 |
| Play | The map, the HUD, the boon choice, pause | M0.C3, M1 |
| Sanctuary | Between maps: summary, upgrades on the colossus's zones, next map | M4.C2 |
| Results | Completed or fallen, materials, entries, the colossus's state | M1.C4 |
| Living Archive | Colossus, creatures, bosses, sites, resources, memories | M4.C3 |
| Memory | A short scene: stills, words, the colossus's theme | M4.C5 |
| Settings | Sound, controls, accessibility, language, data | M5.C2 |
| Lessons | In play, the first journey: one short line and an arrow to a place or a button; once per profile, skippable | M5.A1, M5.C5 |

## The HUD

Kept to the edges, readable at a glance on 360×640:

- **Top:** the Wayfarer's health (left), the colossus's vitality and core energy (right), the zones as three small icons
  that redden and crack when attacked or broken.
- **The Resonator** bar under the health; it glows when a boon is ready.
- **The compass** at the screen's edge toward the colossus when it is off screen, with the distance band's colour
  (05-exploration.md); an objective marker the same way.
- **Bottom:** the move stick (touch, left), the skill buttons (right): Dash, Arc Burst, Guardian's Mark with cooldown
  rings and the energy cost on the mark; Recall and Interact appear only when they apply.
- **The route's progress** as a thin line under the top bar; the encounter's line of text, briefly, at the centre.
- Pause at a top corner; on desktop also `Esc`.

Wide and docked layouts move the meters into side columns and keep the centre clear; sideways puts the stick and the
buttons at the two short edges.

## The boon choice

The game pauses; three cards rise. Each card shows its **target** (Wayfarer blue or colossus teal, with a word, never
colour alone), icon, name, one-line effect, rank (I–III) and rarity. Tap a card to select, tap again or press Choose to
confirm (no accidental pick); keys 1–3 and Enter. The chosen card flies to the Wayfarer or the colossus.

## The sanctuary

The colossus at rest, seen from the side; its zones are tappable hotspots (arms, back; legs, head and core locked with
"later in the journey"). A zone opens its upgrade path: cost, effect, what will change on the body, Buy. Bought
upgrades appear on the model at once. Next map at the bottom.

## Rules

- **One thumb:** everything at 390×844 and 360×640 reachable by one thumb; touch targets ≥ 44 px; no hover-only, no two-
  hand gestures, no long press required (a hold has a button equivalent).
- **Readability:** warnings never rely on hue alone; text ≥ 14 px at 360 wide; the field never darker behind a panel
  than needed; reduced motion honoured.
- **Every string is a key** (`t('…')`); long text checked with `?lang=qps`.
- **Words:** short, warm, never blaming ("The colossus has fallen. It will rise again." not "You failed").
- Screens built from the kit; any new piece added to the gallery and its e2e first.

## Settings

From M5.C2: volumes (music, effects, colossus), mute; controls (stick side, auto-aim strength, mark: tap or drag); screen shake;
reduced motion; colour-blind safe telegraph patterns; text size; language; data (export, import, reset with a typed
confirmation).
