---
name: wrap-up
description: End a The Walking World work session or a task card — verify (the checks the change needs), then update the docs in their one home (systems docs, changelog, status, debt, playable, the GDD and Compendium, ADRs, CLAUDE.md), commit, and record the card done. Use at the end of every card or session, or when the user says "wrap up", "finish", "document it".
---

# Wrap up

## Verify

- The three tiers (docs/systems/testing.md#three-tiers): `pnpm quick` green; the push's hook green
  (the card's full check; no `check:fast` of your own); a visible change: its spec and the
  screenshots it wrote (`--all` if input or layout changed); a mechanic's end: its slow
  tests. A major point (a gate, a foundation changed, before the director plays): `pnpm quiet check`
  and every e2e area `--all`.
- Never claim something works without having run it. Report failures with their output.

## Document (one fact, one home)

Make the edits in one turn, then one `docs(<card or area>): …` commit. **Every card, and every
session without one** (CLAUDE.md golden rule 13):

| Tracking doc | What |
| ------------ | ---- |
| `docs/project/changelog.md` | a card's line is its `pnpm work done --summary` (≤ 500 characters), written by the board; work outside a card: one line by hand, `- YYYY-MM-DD <area> (<DEV_NAME>): …` |
| `docs/project/status.md` | only when your work moves the picture: your area's bullet, Next, the top risks and the date; `pnpm sync` first. Counts are the board's, never copied |
| What you ran | tests, e2e, playtests, the game by hand: what you found in `playtest.md`; `playable.md` when what plays differs from it; what still fails in a task card |
| `> ⚠ Stale …` marks | `pnpm sync` prints them: if your work answers one, fill the doc and delete the mark; a doc you find behind and can't fix now gets one (`> ⚠ Stale since <date>: <what is missing>. <who fills it>.`) |

Then wherever it applies:

| What changed | Where |
| ------------ | ----- |
| How a system works, where its code and tests are | `docs/systems/<system>.md` (create it with the system's first card; then later cards may list it in their read sets) |
| A rule or a number of the game | its GDD chapter (`docs/game/NN-*.md`): the chapters describe the game as built |
| A known problem, a failing test, anything left open | a task card, always and unasked: an unfinished one that fits, or a new one (docs/project/workflow.md#open-items-go-to-a-card) |
| A test only the director can do | the milestone's gate card; it holds no other card back (collaboration.md#gates) |
| What a player can do now | `docs/project/playable.md` (a new Hollow, boon, site, upgrade, screen or dev parameter counts) |
| What a human should check | `docs/project/playtest.md` |
| An architectural decision | a new ADR (`docs/adr/NNNN-*.md` from the template; `pnpm gen` updates the index), or the "As built" bullets of the existing one |
| An asset | its Compendium entry: the facts line equals the file; now, redesign and both prompts |
| Commands, structure, conventions | `CLAUDE.md` (one line per area; keep within its budget) |

The changelog, debt and playtest files merge by union: add lines, don't rewrite others' lines.
Status is shared by everyone: change only your lines, right after a sync. The roadmap changes
rarely and minimally.

## Commit and record

```bash
git add <paths> && git commit -m "docs(<id>): …" && pnpm sync && git push   # or fold into the last feat commit
pnpm work done <id> --summary "…" [--open "…"]     # ≤ 500 characters: it is the changelog line
```

## Budgets

The docs tests check the context budgets (docs/project/context-budgets.md); `pnpm quick` runs them
when a doc changed. A doc at its budget: move a whole section to a new doc and link it, in one
step; never trim words to fit, never raise a budget silently.
