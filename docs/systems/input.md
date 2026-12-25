# Input

`apps/client/src/input/`: devices → the client's `InputState` → one `InputFrame` per step → `step` (ADR 0004, ADR 0010).
The controls as the player sees them: docs/game/14-controls.md. The frame itself (whole numbers, `sanitizeFrame`, the
buttons as bits): docs/systems/simulation.md#the-inputframe.

## The pieces

| File | Holds |
| ---- | ----- |
| `state.ts` | `InputState`: what every device holds now; `frame(view)` once per step; `lastDevice` and `subscribe`; `look()` for the controls |
| `dom.ts` | `attachInput(surface, state, { side })`: keys on the window, mouse and touches on the surface; gestures off; lost focus releases |
| `controls.tsx` | `TouchControls`: the floating stick (drawn while held) and the three skill buttons (`SkillButton`, the kit piece) |
| `stick.ts` | the floating stick's math: zone, dead zone, strength, the base trailing the thumb |
| `view.ts` | `InputView` (screen direction → map, the ground under a pointer, the Wayfarer); `planeView`, `cameraView`, `yawScreenToMap` |
| `tuning.ts` | `TUNING` (the feel in one table) and the key bindings |
| `InputPad.tsx` | the development pad `/?input`: a marker walks by the frames (e2e `input`) |

The session (M0.C3) owns one `InputState`, attaches it to the game's surface, mounts `TouchControls` over it, and calls
`frame(view)` once per simulation step with a `cameraView` from its camera, never per animation frame.

## Devices

- **Keys by `event.code`** (the same place on every layout; AZERTY plays ZQSD): WASD and arrows move, Space and
  Shift dash, Q burst, E the Mark, F interact, R recall (held), Esc and P pause. Keys with Ctrl, Alt or Meta and keys
  in a text field are the browser's. A used key's default is prevented (no scroll on Space or the arrows); repeats
  change nothing.
- **Mouse:** the left button held moves toward the ground under the cursor (nothing within 0.25 m, full speed from
  1.5 m); the right button holds dash (docs/game/14-controls.md; ADR 0010's "right button for Arc Burst" is older).
  The skill buttons click.
- **Touch:** the floating stick starts anywhere on its side's two thirds of the surface (left by default; `side`
  mirrors it and the buttons, the settings' `stick`); a dead zone of 8 px, full strength at 56 px, past which the base
  trails the thumb. The skill buttons under the other thumb; a stick and a button at once is two thumbs, never one.
- Screen directions are turned into map directions by the view: under the follow camera, screen up is map +X +Z (north-east: the route runs up the screen).
  Keys, stick and mouse add up and are clamped to a full stick, so every device gives the same frame for the same
  intent (unit tests drive each to identical frames).

## Guardian's Mark

- **Tap** its button, or **E with no mouse** over the game: the mark fires with no aim (the skill picks the group).
- **Drag from the button:** past 14 px it aims (110 px of drag = the full 9 m); release marks there; released within
  24 px of the button, it is cancelled. The frame carries the aim while aiming (the reticle), the `mark` bit on release.
- **E with the mouse over the game:** aims at the cursor while held, marks on release.
- **Mouse click on the button** arms it; the next left click on the game marks there (and does not move); a second
  click on the button marks with no aim; a right click or Esc disarms.
- The settings (settings.md): `mark: tap` never aims from a touch (every release marks the best group); `aim:
  strong` first draws an aimed mark to the nearest Hollow within 3 m (`markStrongSnap`, the view's `nearestHollow`).
- The aim is clamped to 9 m; a mark aimed exactly at the Wayfarer becomes half a metre north, since (0, 0) means "no aim".

## Buffering, release, the device

- A press reaches the frames for at least **6 steps** (`bufferSteps`) even when let go at once; a hold lasts as long
  as it is held. The simulation sees one press (`pressed`) and may act on any step the bit is up.
- **Lost focus** (window blur, hidden tab, a cancelled pointer, detaching) releases every key, pointer, stick and
  button and drops anything buffered: nothing walks or fires on its own.
- **Browser gestures off** over the surface: `touch-action: none`, no selection, no callout, no overscroll, no context
  menu. The skill buttons do the same.
- **The last used device** (`touch`, `mouse`, `keyboard`) is `lastDevice`; `subscribe` tells the HUD when it changes
  (key hints or touch controls).
- **The offer:** `choose(i)` puts a boon choice in the next frame, once. The boon screen (M4.C1) goes through the
  session instead (`Session.choose`: one step with the card, the session not stepping meanwhile); its keys (1–3, the
  arrows, Enter, Space) are caught before the input while it shows (hud.md#the-boon-choice).

## Tests

`state.test.ts` (each device to the same frames, under the camera's yaw too; the stick; buffering; release; every Mark
gesture; the device; the choice), `view.test.ts` (the yaw against the camera's view direction; the ground pick).
e2e `input` (`/?input`, every project): the marker walks by keys, mouse and touch; dash and the Mark reach the frames
(click-then-click on desktop); a blur stops a held key.
