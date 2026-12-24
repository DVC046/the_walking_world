# Work records

Written by `pnpm work` (tools/work), one file per card, so parallel users never edit the same file:

- `claims/<card id>.md` — who holds a card and since when (`pnpm work claim`, removed by `done` or
  `release`). A claim is committed and pushed at once: two people claiming the same card collide at
  push time, and the second claim is undone.
- `done/<card id>.md` — who finished it, when, a short summary and what is open (`pnpm work done`).

Don't edit these by hand except to fix a mistake (in its own commit). The board: `pnpm work`.
Rules: docs/project/collaboration.md.
