# Playtest log

What was run or played, and what was found; newest last, one line each. Rotated to archive/ at each milestone gate.
For people to check: marked `CHECK`.

- 2026-12-24 M0.D0c: `pnpm check:fast` green; `pnpm e2e --all` (smoke, ui-gallery on five screens and WebGL 2): 30 passed after
  two fixes: boon card heads overflowed 34 px on phones (the head now wraps), and the upright phone's title was all fog (the
  fog now follows the camera's distance). Screenshots looked at: title on phone, sideways, desktop; the gallery on phone.
- CHECK the title on a real phone: does the colossus read, is the text comfortable (setup.md#a-phone).
