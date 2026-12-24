---
name: pickup
description: Pick up the next piece of work on The Walking World — sync, finish your own claims or claim the best free task card, read only its read set, build it full stack, commit often, and record it done. Runs in a fresh subagent, so every card starts on a clean context. Use for prompts like "let's continue the works", "check the milestones and pick up the line where you can work", "next task", "continue", "what can I work on", or a scheduled auto-continue.
context: fork
agent: general-purpose
---

# Pick up work

The request: $ARGUMENTS

**You run in a fresh context** (`context: fork`): this is the `/clear` between cards, built in. You
have no conversation history and cannot ask the user; where this skill says "ask", put the
question in your final message and stop. CLAUDE.md applies (read it first if it is not in your
context). Your final message is the report the main chat relays.

The board, the claims and the rules: docs/project/collaboration.md. Cards: docs/milestones/.

## 1. Sync and look (≤ 2k tokens of output)

```bash
pnpm sync            # pull --rebase (autostash), install if needed, regenerate; prints your inbox
pnpm work mine       # your open claims: finish these first
pnpm work next       # else: the best free card (DEV_LANE preferred), its read set and budget
```

`.env` must have `DEV_NAME` and `DEV_SLOT`; if not, ask the user (or, in an unattended run, use the
values already there). If `pnpm sync` stops on a conflict, resolve it per collaboration.md#conflicts
before anything else.

Read the inbox `pnpm sync` printed (or `pnpm work inbox`) before choosing: answer questions for
you (`pnpm work reply <id> "…"`) from the code and docs, or ask the user; a `⚠ your claim … changed`
or `⚠ unpushed … will be refused` line means the same card twice: follow
collaboration.md#the-same-card-twice first. A `⚠ Stale …` mark: fill it when your session does
what it asks (often: runs the game).

## 2. Choose and claim

- Prefer, in order: your own open claim → the suggestion from `pnpm work next` → another free card
  of the lowest milestone. The user's explicit request overrides all of these.
- Until the MVP no card waits on the director (collaboration.md#gates): build what needs a host or a decision behind an
  adapter or a default. A card that cannot be built without the director after the MVP (store accounts) and a gate that waits on a
  verdict: skip it, take the next free card; mention it in your final message. A card that only lacks a test by the
  director is not one of these: build it, record it done, put the test on the gate card (collaboration.md#gates).
- `pnpm work claim <id>`. If it fails because someone was faster, take the next free card.
- `pnpm work show <id>` warns about overlapping claims: stay inside your `touches`; hub files get
  small additive edits after a fresh read.

## 3. Orient narrowly

Read only the card's read set and its debt lines (`grep -A3 "\[<id>\]" docs/project/debt.md`), in one call (anchors: that section; several files or `sed -n`
ranges in one command, or parallel reads). Grep before opening code; read the lines you need. Total orientation ≤ 15k tokens (docs/project/context-budgets.md). The card's size
(S ≈ 60k, M ≈ 150k, L ≈ 250k tokens) is the session's budget: if it will not fit, split the card
(a planning commit: docs/milestones/README.md#editing-the-cards) and claim the first half.

## 4. Build

Follow docs/project/workflow.md (schema → data and assets → rules → host → client →
tests). Golden rules in CLAUDE.md. Plan each step's reads and edits, make them in as few turns as
you can, then check and commit it:

```bash
pnpm quick       # the changed files: Biome, tsc, the related tests; one line
git add <paths> && git commit -m "feat(<id>): <what>" && pnpm sync && git push   # the hook: the full check
```

While building a visible change, run its spec on the upright phone (`pnpm quiet e2e <area> -g "…"`); no
`check:fast` of your own (docs/systems/testing.md#three-tiers). Push at least hourly and always
before you stop. Dependencies go in their own commit. Blocked by
another card or person: `pnpm work wait <id> --on <card|name> "what you need"`, then take another
card meanwhile.

**Past your size** (S ≈ 60k, M ≈ 150k, L ≈ 250k tokens of context; ~100 tool calls is a long run):
finish the step at green, commit `wip(<id>): …, next: …`, push, and end with a report that says
the card continues: the main chat runs `/pickup` again, which takes the claim up in a fresh context.

## 5. Finish

- Verify per the card's "done when": the last push's hook green; layout or input changed: the
  area `--all`; a mechanic's end: its slow tests.
- Document (`/wrap-up`), every edit in one turn, where it applies: the systems doc,
  `docs/project/status.md` (only when the card moves the picture), playable.md, one
  playtest line for what ran, the Compendium and briefs, the GDD chapter when a rule or number
  changed, CLAUDE.md if commands or locations changed.
- Every known problem or open item, yours or met on the way: into a task card, unasked
  (docs/project/workflow.md#open-items-go-to-a-card).
- `pnpm work done <id> --summary "<≤ 500 characters>" [--open "<what is left>"]`: the summary is
  the changelog line, written for you.
- **Then stop** (one card per context, CLAUDE.md): report and end. Never start a second card here;
  the main chat forks a fresh context for it. A card is done or not: an unfinished card keeps its
  claim, and your last commit message says where you stopped (`wip(<id>): …, next: …`). Release a
  claim you will not come back to (`pnpm work release <id>`).

## Final message

Which cards were done (ids, one line each), or that the card continues (its `wip` commit), what is
open or blocked and why (with the card that now holds each open item), what needs the
director, and what is free next.
