# The HUD

The play screen's heads-up display (card M1.C3, docs/game/13-ui-ux.md#the-hud), in the client (client.md#the-session):
it reads the session and never writes the world. The proof is `e2e/specs/hud.spec.ts`.

`game/projection.ts` (no three): `project` writes the world in brief, the meters
(health, vitality, core energy), the zones with the step each was last hit, the route's progress (distance over the path),
the encounter's last line, the counts; the session keeps the little memory state lacks (`noteEvents` after every step:
`zone_hit`, `phase`'s message) and counts the events the HUD shows at once (`HUD_EVENTS`). `ui/hud/Hud.tsx` takes a
projection ten times a second and at once when that count moves, into React; the compass and up to three ember chevrons
follow the camera every animation frame by reference (`screen.ts` projects a world point, `look.ts` places a marker at
the edge of the room between the top and the skill buttons, pure and tested). The top: health left; vitality, a thin
energy bar and the three zone icons (`ZoneIcon.tsx`: worn under half reddens, broken red with a crack, a hit glows 45
steps) right; pause in the corner; the progress line under them (between the columns when docked or sideways). The
encounter's line shows 4 s at a third of the height. The compass (the colossus, the distance in m, the colour of the simulation's band
`world.wake.band`, exploration.md#the-bands: Wake teal, exploring gold, far ember and pulsing, lost ember, thicker and
pulsing faster) shows when the colossus's feet and middle are both off screen or the Wayfarer is past the Wake; a chevron marks a warning that hurts within 18 m of the Wayfarer whose place is off screen; a violet beating one marks a
body winding up a spit off screen (M3.C3; four chevrons at most, the warnings first). While the colossus works a siege's
rocks, `SiegeBar.tsx` shows its progress under the top (journey.md#the-siege); through a boss's or a marked elite's fight
`BossBar.tsx` there shows its name, health, phase notches, roar and open weak points (boss-screen.md#the-bar).
Pause: the button, Esc or P (caught before the input, so Esc cancels an aimed Mark first); the panel offers Resume, Settings (the settings
screen over the field; Back or Esc return to the pause) and Leave (the journey ends as left: the result screen, client.md#the-shell). The HUD's root carries `data-band`. Outside the Wake the
recall button stands above the skill buttons (M2.C1, wake-screen.md); the compass keeps above it. A site in reach
brings the Interact button beside it, and a find the discovery's card (M2.C3, sites-screen.md). A paint first drawn mid-run makes Chrome's raster build its GPU pipeline then (160–420 ms on WebGPU, card M3.C6): for the screen's first 60 frames `Warm` draws copies of the recall, Interact and compass a speck at full opacity, their rings half filled then empty, then hides them; a new HUD piece that first shows mid-run joins it (`skills.spec.ts` times the first dash, leaving and Hollow). The bars' fills keep a layer of their own (`will-change`): a first hit's transition built the rounded clip's pipeline (M3.D3). The Resonator's bar (M4.C1) is a small one under the health: the fragments into the bar filling (`resonator` in the
projection), full and glowing while an offer stands. The boon choice over the field (`ui/screens/BoonChoice.tsx`,
boon.css) is below. `pnpm e2e hud --all` keeps it off the controls and
inside the screen, and the pseudo-locale fitting.

## The boon choice

Card M4.C1, docs/game/13-ui-ux.md#the-boon-choice. While an offer stands the play screen's session waits
(`Session` `choice: 'wait'`, client.md#the-session): no steps, and the input lets go of what it holds as the cards rise
(`onChoosing`). Three `BoonCard`s (the target in its colour and word, the rarity, the icon, the name, the line, the
rank I–III) over the dimmed field, below the HUD's top (`--ww-hud-top`, measured with the markers' room; sideways the
panel covers it, as the pause does); stacked on the upright phone, a row where there is width. A tap or click selects;
a second on the same card, Choose, or Enter (Space too) takes it; keys 1–3 select and the arrows move, caught before the
input. `Session.choose(i)` runs one step with the card in its frame, so the log holds it and replays. The chosen card
then flies to its target's side of the top (520 ms, `FLY_MS`) as the panel gives way; a second offer waiting shows at
once. The pause opens over it (its keys off meanwhile). `Warm` draws the dimmed field, a lifted card's glow and the
full bar as the screen opens. `pnpm e2e boons --all`: a choice by the project's pointer and one by the keys, the steps
standing until then, the run replayed in Node; the pseudo-locale; on the phone the opening and the flight timed.
