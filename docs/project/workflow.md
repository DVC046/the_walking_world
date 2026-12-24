# The session protocol

Every session — human or AI — follows it, so any session can pick up the whole picture. Several
sessions run at once: docs/project/collaboration.md.

## 1. Orient (≤ 15k tokens)

`CLAUDE.md` loads the status, the roadmap and the overview (≈ 6k tokens). Then `pnpm sync`,
`pnpm work mine` (finish your own claims first), else `pnpm work next`, and read **only the card's
read set** (`pnpm work show <id>` prints it with its size). Confirm the card still fits; if not, say
so and fix the card (a planning commit) before building.

## 2. Plan

Anything bigger than a small fix gets a short plan: the layers it touches, data shapes, tests, docs.
Vertical slices: one thing working end to end over many half-things. If the card is bigger than its
size, split it (docs/milestones/README.md#editing-the-cards) before starting.

## 3. Build, full stack, in this order where it applies

1. Schema (`packages/shared/src/schemas`), then `pnpm gen`.
2. Content data and assets (each asset made to its Compendium entry in the card that needs it:
   simple low-poly, on the material slots; `/asset`).
3. Rules (`packages/shared/src/rules`, `packages/worldgen`, `packages/game-core`): pure functions,
   systems in the ordered step, events out.
4. The host seam and the profile: ops and answers, migrations.
5. Client: rendering, input (touch first, then mouse and keyboard), UI through the kit and `t()`.
6. Tests at each layer.

## 4. Verify

The three tiers (docs/systems/testing.md#three-tiers): small checks along a card, full ones at the
major points.

- After each step: `pnpm quick` (the changed files: Biome, tsc, the related tests; one line).
- Building a visible change: its spec on the phone (`pnpm quiet e2e <area> -g "…"`).
- A card's end: the pre-push hook (`pnpm sync && git push`) is the full check; no `check:fast` of
  your own. Layout or input changed: the area `--all`. A mechanic's end: its slow tests.
- The major points (a gate, a foundation changed, before the director plays): `pnpm check` and
  every e2e area `--all`.
- Visual changes: the screenshots the spec wrote (`screenshots/e2e-*.png`), or the asset's sheet.
  Never claim it works without having run it.

## 5. Document (the same session; the `/wrap-up` skill)

One fact, one home; link the rest. Nothing done goes unnoted (CLAUDE.md, golden rule 13): a stale
tracking doc misleads every session after yours.

**Every session, card or not**, before it stops and pushes:

- Work outside a card (a fix, a tool, a docs pass): a changelog line with its area
  (`- 2026-12-24 work (ana): …`).
- Tests, e2e, playtests or a look at the running game: what you found in `docs/project/playtest.md`;
  `docs/project/playable.md` when what plays differs from it; `docs/project/debt.md` for what fails
  and stays failing, with its card (below). A run that found nothing new still fills a `Stale` mark it can answer.
- A tracking doc you find behind and can't bring up to date now: add
  `> ⚠ Stale since <date>: <what is missing>. <who fills it>.` under its title. `pnpm sync` prints
  every such line, and that `status.md` is behind the board, to everyone until it is fixed; the
  session that fills the doc deletes the line.

**Every card** (its doc edits in one turn, one `docs(<id>): …` commit):

- The changelog line is the `--summary` of `pnpm work done` (≤ 500 characters), written with the
  record; never add one by hand for a card.
- `docs/project/status.md` only when the card moves the picture: its area gains what its bullet
  does not name, a top risk moves, something now waits on the director. Counts and free cards are
  the board's (`pnpm work`), never copied there. `pnpm sync` right before you edit it; change only
  your lines.

Then, where they apply:

- **The card's done record** (`pnpm work done`): what was built, what is open — two lines.
- Every known issue you leave: into a task card (below).
- `docs/systems/<system>.md`: how it works, where the code and tests are.
- The GDD chapter, if the design changed; an ADR, if an architectural decision was made or changed.
- The Compendium: every asset's entry (now, redesign, image prompt, 3D prompt), effects, UI and audio too.
- `docs/project/playable.md`, if what a player can do changed (a new Hollow, boon, site, upgrade, screen or dev parameter).
- `CLAUDE.md`, if commands or "where things live" changed (one line per area).

### Open items go to a card

A known problem, a failing test or anything left open goes into a task card in the session that finds it, without asking (a rule
carried over from the earlier projects). A done record, a debt line or a report alone is not enough: nobody picks those up.

1. **An unfinished card covers it** → add it to that card's `do` (and `done when`). Held by someone else: also tell them,
   `pnpm work note <id> "…" --to <name>`.
2. **None does** → a new card at the end of its lane, in the milestone that must not end without it, with what was seen, how to
   repeat it and what is already ruled out. Add it to the `needs` of that milestone's gate and of the next `M<n+1>.G0`.
3. **Only the director can test it** → the milestone's gate card (collaboration.md#gates).

Commit it on its own (`docs(milestones): …`), push at once, and name the card in your report. `docs/project/debt.md` keeps only
detail that does not fit a card (≤ 1,600 bytes), tagged with the unfinished card that will fix it.

## Definition of done (a card)

- [ ] Works end to end in the running game where it has a visible part (not only in tests).
- [ ] Data-driven: no content in engine code; player text only through keys.
- [ ] Deterministic: the same seed and log give the same hash; no content id in the simulation.
- [ ] Works by touch at 390×844 and 360×640, and with mouse and keyboard; fits all four layouts.
- [ ] Tests cover its rules and invariants; the checks are green; pushed.
- [ ] Everything left open is in a task card.
- [ ] Docs updated (above): the systems doc; status.md if the picture moved; every new asset has its
      Compendium entry; generated files current.

## Working economically

- One card per context: `/pickup` runs each card in a fresh subagent; size the work to the card;
  split rather than overrun (context-budgets.md#session-habits-that-save-tokens).
- Read narrowly: grep first, then the lines you need (`offset`/`limit`); never read the changelog,
  a milestone file or the Compendium whole.
- Batch: a step's reads in one call, its edits in one turn. Stop a long run with a `wip` commit.
- Run narrowly: `pnpm quick` after a step; the full checks at the major points.
- Diagnose with a focused probe (a throwaway test that starts at the step in question).
- Edit with the editor tool or a script file; shell heredocs mangle backticks and backslashes.
- Look at few images: the one asset sheet; the screenshots of the spec you ran.
- Write each fact once.
