# 14 · Controls

Touch, mouse and keyboard from one input boundary (ADR 0004, ADR 0010): devices → `InputState` → `InputFrame` →
`step`. A frame holds the move vector, an aim offset, and the buttons `dash`, `burst`, `mark`, `interact`, `recall`,
`pause`; the boon choice is a frame too.

| Action | Touch (one thumb) | Mouse | Keyboard |
| ------ | ----------------- | ----- | -------- |
| Move | Floating stick: touch anywhere on the left two thirds and drag | Hold the left button toward a place | WASD / arrows |
| Attack | Automatic (the nearest Hollow in the arc) | Automatic | Automatic |
| Dash | Button; in the moving direction | Right button | Space / Shift |
| Arc Burst | Button | `Q` or the button | Q |
| Guardian's Mark | Tap: at the best group in range · drag from the button: aim, release to mark | Click the button, then click the place | E: best group · hold E + aim with the mouse |
| Interact | A button that appears near a site or a relic | Click it | F |
| Recall | Hold the recall button 1 s (appears outside the Wake) | Hold it | Hold R |
| Choose a boon | Tap a card, tap again | Click, click | 1–3, Enter |
| Pause | Top corner | Click | Esc / P |

## Rules

- **One thumb plays the game:** the stick and the buttons fit in one hand's reach on 390×844 and 360×640; the stick can
  be set left or right. Holding the stick while pressing a button uses two thumbs at most, never a gesture of two
  fingers on one spot.
- **Auto-aim is generous:** the Mark picks the largest group within range of the Wayfarer, then the nearest; the
  aimed mark snaps to a group within 1.5 m (auto-aim set strong: first to the nearest Hollow within 3 m). A tap is always
  enough; the Mark can be set to tap only, a touch never aiming.
- **No precision required:** no input needs a frame-perfect press; dash and skills buffer for 6 steps.
- **Keyboard and mouse are complete:** every screen works with both; focus rings in the kit; no hover-only.
- Controllers after the MVP (Electron, M7).
