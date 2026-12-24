# Context budgets

Every AI session pays for what it reads. These budgets keep a session's tokens on the work, and the
tests in `tools/validation/src/context-budget.test.ts` enforce them (`budgets.ts` holds the
numbers; ≈ 4 bytes per token).

## What every session pays (always loaded)

| File                         | Budget   | Holds                                             |
| ---------------------------- | -------- | ------------------------------------------------- |
| `CLAUDE.md`                  | 9.5 KB   | Rules, commands, the pickup protocol, where things live |
| `docs/project/status.md`     | 3 KB     | Where we are, next, top risks                     |
| `docs/roadmap.md`            | 4 KB     | Milestones, the MVP boundary, how work flows      |
| `docs/game/00-overview.md`   | 5 KB     | Pitch, pillars, loop, the MVP                     |
| **Total**                    | **21 KB ≈ 5k tokens** | A test also checks CLAUDE.md imports exactly these |

## Where the tokens go

Measured in an earlier project with the same tooling, on 45 card runs (their transcripts' usage): a run made 103 API calls on
average, and **every call re-reads the whole context**, so a run costs about its calls times its
mean context: 16M input tokens a card, a peak of 213k. A run's cost grows with the square of its
length; cutting each at ~130k and going on in a fresh context would have saved about a third.

- What fills the context: the base 30 % (system prompt, tools, CLAUDE.md and its imports: 46k a
  call), tool output and edits 27 %, thinking and text the rest.
- What the calls follow (a call charged to the step before it): reads 44 % (97 % of read calls
  read one file), board and git 12 %, typecheck, Vitest and Biome 11 %, edits 10 %, `check:fast`
  and e2e 6 % (2.3 and 2.5 runs a card; 86 of 115 e2e runs on all three projects).
- By phase: the docs at a card's end 28 %: 25 calls a card, half of them measuring and trimming
  docs that sat at their budget (status.md alone 5 %).

The remedies are the habits below and the three tiers of tests (testing.md#three-tiers).

## Orientation: ≤ 15k tokens

Auto-loaded (≈ 5k) + `pnpm work next`/`show` output (≈ 1k) + the card (≤ 1.6 KB) + its read set,
read in one call (`pnpm work show` prints each item's size; keep it ≤ 8k tokens: link sections
with `#anchor` rather than whole files).

## Session budgets by card size

| Size | Tokens  | Typical card                                              | Checks to run |
| ---- | ------- | --------------------------------------------------------- | ------------- |
| S    | ≈ 60k   | One module, a few files, tests; a small asset or screen    | `pnpm quick` after each step; the pre-push hook |
| M    | ≈ 150k  | A system or a full feature in one package plus its wiring  | as S, plus its spec on the phone if it shows |
| L    | ≈ 250k  | A cross-layer feature, a screen with its rules and art; split if it grows | as M, plus the area `--all` or its slow tests once |

A card that will not fit its size is split before it starts (docs/milestones/README.md). A run that
grows past it stops at a green step: `wip(<id>): …, next: …`, pushed; a fresh `/pickup` goes on.

## Docs read on demand: one file, one sitting

| Kind                              | Budget  | How to read it                     |
| --------------------------------- | ------- | ---------------------------------- |
| GDD chapter (`docs/game/NN-*.md`) | 16 KB   | the section the card links          |
| Compendium file                   | 40 KB   | grep the id, read the entry         |
| System doc (`docs/systems/*.md`)  | 12 KB   | whole                               |
| ADR                               | 6 KB    | whole                               |
| Milestone file                    | 32 KB   | never whole: `pnpm work show <id>`  |
| Lane brief (`docs/lanes/*.md`)    | 4 KB    | whole (in most read sets)           |
| Technical design                  | 26 KB   | the section the card links          |
| Project doc (`docs/project/*.md`) | 14 KB   | the section needed                  |
| Rotated log (`docs/project/archive/`) | 40 KB | grep, never whole              |
| Skill (`.claude/skills/*`)        | 7 KB    | loads whole when invoked            |

Exempt (read by grep only): the append-only logs `changelog.md` and `playtest.md` (rotated at each
gate) and `debt.md` (a line per open issue, deleted when fixed, reviewed at each gate).

## Output budgets

- Commands print summaries: turbo runs with `--output-logs=errors-only`; `pnpm work` prints one
  screen; the asset CLI prints one stats line and writes one sheet image.
- Long runs go through `pnpm quiet` (the whole output in `.logs/`, gitignored); read a log only
  for the failure it names.
- Images: the one sheet per asset; the screenshots of the spec that ran; ≤ 3 per iteration. While
  iterating on one aspect, `pnpm asset <id> --view close` saves that view alone (a sixth of the
  pixels); read the full sheet once at the end.
- Tests off a terminal print dots and failures (`vitest.shared.ts`); add `--silent=false` only to
  see a test's logs.

## Session habits that save tokens

A step costs the whole conversation so far, read again. The biggest saving is a short session; the
rest keeps each step small and the steps few.

- **One card per context.** `/pickup` forks a fresh subagent for each card (`context: fork`), so
  a finished card's context never reaches the next one and nobody has to remember `/clear`. The
  main chat only invokes it and relays reports; `/clear` it after long ad-hoc work.
- **Stop a long run.** Past the card's size (or ~100 calls), finish the step at green, commit
  `wip(<id>): …, next: …`, push and end; a fresh `/pickup` continues the claim for less than the
  long run's next calls would cost.
- **Batch.** Plan what a step needs, then read it in one call (several files, or `sed -n` ranges
  in one command, or parallel tool calls); make a step's edits in one turn; commit, sync and push
  in one command. Do not inspect between small steps.
- **Small checks along the way, full ones at the major points** (testing.md#three-tiers):
  `pnpm quick` after a step (one line); the pre-push hook is a card's full check; no `check:fast`
  of a card's own. e2e: the spec of the change on the phone (`pnpm e2e` defaults to it).
- **`pnpm quiet <script>`** for anything long: one line when green, the first failure when red,
  the whole log in `.logs/`.
- **Write each fact once.** A card's `pnpm work done --summary` is its changelog line (≤ 500
  characters); the details go to the systems doc only; status.md changes only when the picture
  moves; playtest.md gets one line for what ran.
- **A doc at its budget is split, never trimmed**: move a whole section to a new doc (or the next
  level down) and link it, in one step. Trimming words to fit costs ten calls and loses facts.
- **Edit with the editor tool**, not scripts or `sed`: a file you have read that changes behind
  the editor's back is sent to you again as a diff.
- **Write code already formatted** (Biome: width 110, two spaces, single quotes, trailing commas):
  `pnpm quick` writes Biome's fixes, and every reformat is a diff sent back.
- **Read narrowly**: the card's read set, then grep and the lines you need. Never re-read a file to
  check an edit; never read a doc with anchors whole.
- **Images last**: prefer numbers from the dev handle or a test; read a screenshot only for a
  visual change, at most three per iteration.
- Keep `docs/project/status.md` short and current: every session loads it.

## Changing a budget

Raise one only with a reason in the commit and this file updated. Prefer moving detail out of an
always-loaded file into a doc that is read on demand.
