# Working in parallel on main

Three or four people (or AI sessions) work at once, all on `main`, without stepping on each other.
Four things make that safe: **one clone per person**, **claims as files**, **small commits pushed
often**, and **generated files never committed**.

## The remote

`origin` is to be created by the director (planned: **https://github.com/DVC046/the-walking-world**). Until it exists the
board works in one clone: claims and done records are commits, and `pnpm sync` says "no remote yet". A claim locks a
card once its commit is pushed.
Commit as the person you are with a repo-local identity (`git config user.name` / `user.email`; check it in every new
clone, the machine's global one may be another); a URL with your GitHub user in it
(`https://<user>@github.com/DVC046/the-walking-world.git`) makes Git Credential Manager pick that account when a machine holds
several. History is never rewritten once pushed.

## One clone per person

- Each person works in their own clone (`git clone <the repository URL>
  the-walking-world2`). Two people never share a working directory. (Git worktrees cannot check out
  `main` twice, so they don't fit this flow.)
- Each clone has its own `.env` with **`DEV_NAME`** (your handle: on claims and in commit trailers)
  and **`DEV_SLOT`** (0–3, unique per clone on the same machine). The slot offsets every port
  (client 5530+10·slot, e2e 5535+10·slot), so four clones run side by side. There is no database:
  each clone's browser keeps its own profile per port. Optional **`DEV_LANE`**
  (A–D) makes `pnpm work next` prefer your lane.
- The same GitHub account may be shared; the handle in `DEV_NAME` tells claims apart.

## The loop

1. **Sync:** `pnpm sync` (pull --rebase with autostash, install if dependencies changed, regenerate),
   then it prints your **inbox**: new notes for you, open questions waiting for your answer, a claim
   of yours that changed hands, commits the guard would refuse. Answer questions for you first.
2. **Pick:** `pnpm work` (the board) or `pnpm work next` (one suggestion with its read set).
3. **Claim:** `pnpm work claim <id>`. It writes `work/claims/<id>.md`, commits only that file and
   pushes at once. If someone claimed it a second earlier, the push conflicts and the claim is
   undone for you: pick another. **Never work on a card you have not claimed.**
4. **Build** in the card's `touches`. Commit after every verified step: `feat(<id>): …`,
   `fix(<id>): …`, `docs(<id>): …`. Before each push: `pnpm sync`, then `git push`. The pre-push
   hook first runs the **card guard** (commits name only cards you hold, or done ones), then the
   checks the change needs (docs only: the docs tests; code: gen, typecheck, lint on changed files,
   affected tests and the repository's rule tests but not e2e, content).
5. **Finish:** `pnpm work done <id> --summary "what was built" [--open "what is left"]`. It deletes
   the claim, writes `work/done/<id>.md` and the changelog line (the summary), and pushes. The
   cards it unblocks are printed.

Push at least every hour of work, and always before stopping. An unpushed afternoon is how two
people end up resolving the same conflict.

## Talking

Notes are files too (`work/notes/<id>.md`, one per note, pushed at once), so they never conflict and
reach the others on their next `pnpm sync`. Write them for a reader who has none of your context.

| When | Command |
| ---- | ------- |
| You need an answer from someone | `pnpm work ask <name\|all> "…" [--card <id>]` |
| Your card cannot go on until another card or person | `pnpm work wait <your card> --on <card\|name> "what you need"` |
| Others should know something about a card | `pnpm work note <card> "…" [--to <name>]` |
| You answer, or a wait is over | `pnpm work reply <note> "…"` · `pnpm work resolve <note>` |
| What is for you | `pnpm work inbox` (also after every `pnpm sync`) |

A question stays open until a reply. A wait stays open until a reply, until the card it waits on is
done, or until its own card is released or done. The board lists the open ones and marks a waiting
card `⏸ waits on …`; `pnpm work show <id>` prints a card's notes. While you wait, take another card.
An AI session answers what the code and docs answer and asks the user the rest; a question nobody
can answer yet goes to the user, not into a guess.

## Ownership and shared files

- A card's `touches` are its paths. Stay inside them; anything else is a small, additive edit made
  right after a fresh read of the file.
- **Hub files** everyone touches, additively: `packages/game-core/src/step.ts` (one line per
  system), `packages/shared/src/schemas/index.ts` (one export line), `tools/validation/src/kinds.ts`
  (one entry), `apps/client/src/game/session.ts` (a hook into a new module), locale files
  (`locales/en/*.json`: add keys in your own block), `CLAUDE.md` (one line per area), `package.json`,
  `docs/project/status.md` (a wrap-up that moves the picture: `pnpm sync`, then edit only your
  lines; on a conflict, take main's side and redo your lines).
- **Dependencies:** add them in their own commit (`chore(deps): add qrcode to scripts`), and
  push it immediately, so the lockfile changes once and early.
- `pnpm work show <id>` warns when your card's paths overlap another claimed card. Talk to its owner
  (`pnpm work ask <owner> "…" --card <id>`), or split the work.

## Conflicts

During `pnpm sync` (a rebase), git may stop on a conflict:

- **`pnpm-lock.yaml`**: take main's version, then reinstall to re-add yours:
  `git checkout --ours pnpm-lock.yaml && pnpm install && git add pnpm-lock.yaml && git rebase --continue`
  (during a rebase, "ours" is main and "theirs" is your commit).
- **A generated file that is committed** (`docs/adr/README.md`, the Compendium's asset table):
  take either side, then `pnpm gen` and `git add` it. Never merge generated text by hand.
- **Append-only logs** (`changelog.md`, `debt.md`, `playtest.md`) use git's union merge
  (`.gitattributes`): both sides' lines are kept; just check the order.
- **A work record** (`work/claims/*`, `work/done/*`) conflicting means two people touched one card:
  stop and look at who holds it.
- **Your own code**: merge it, run the tests of the files, `git add`, `git rebase --continue`.
  If it gets confusing: `git rebase --abort` returns you to before the sync; ask.

Never `git push --force` on main; never `git reset --hard` with uncommitted work.

## The same card twice

**Prevented.** The claim is the lock: claiming syncs first, refuses a card someone holds, and
counts only once its push lands on main; a claim that loses a race (or meets a done record) is
taken back, commit and file. A holder is a name **and** a slot: two clones with the same `DEV_NAME`
are two holders. The pre-push **card guard** (`pnpm work guard`) refuses commits whose scope names
a card you do not hold (`feat(M1.D2): …` while M1.D2 is someone else's, or nobody's); done cards
take anyone's follow-up fixes.

**Noticed.** `pnpm sync` warns when a claim of yours changed hands (a take-over, a forced release,
someone else's done record) and when unpushed commits name a card you do not hold.

**Handled.** The claim on main wins; nobody force-pushes or deletes the other's work.

1. Stop working on the card. Commit what you have (`feat(<id>): …`; it stays local).
2. `pnpm work park <id>`: your unpushed commits on that card go to `.work/parked/<id>/` as patches
   (local, gitignored), your other commits stay, and the holder gets a question.
3. Take another card meanwhile.
4. The holder decides: `pnpm work share <id> <you>` (you may commit on it too: then
   `pnpm work unpark <id>`, check, push), or a release or split (claim your part, then unpark), or
   "no" (delete `.work/parked/<id>`).

When `park` cannot separate the commits (a later commit builds on them), it changes nothing: save
them with `git format-patch origin/main..HEAD -o .work/parked/<id>/`, then ask the user.

## Stale claims

The board marks a claim **STALE** when neither its claim nor any commit naming the card is newer
than 72 hours. Ask the user before taking it over (`pnpm work claim <id> --take-over`), and tell the
old holder (`pnpm work note <id> "…" --to <them>`); their next sync warns them too. Release your own
claims you will not finish: `pnpm work release <id>`.

## Gates

A milestone's gate card (`M<n>.G1`) is taken by one person when all its needs are done. Others keep
working on the next milestone's free cards meanwhile; the gate only adds fixes and records.

**What waits on the director holds nothing back until the MVP** (the director, 2026-12-23). A test, a playtest, a look on a real
phone or a verdict that only the director can give stays open on its gate card, M1.G1's "is it fun?" included, and every other
free card goes on:

- A host, an account or a decision only the director can give is built behind an adapter or a default and proven
  locally; the real thing is done on the MVP gate.
- The next planning card (`M<n+1>.G0`) needs the milestone's work cards, not its gate, and runs the gate's machine half
  (`pnpm check`, `pnpm e2e --all`). The gate itself is not recorded done without the director.
- A card whose only missing proof is such a test is recorded done (`--open` names the test), and the test is added to its
  milestone's gate card. Never claim that it was passed.
- Reports list what waits on the director; `status.md` keeps the list.
- A verdict that is not "good" becomes cards, and the open cards of the next milestone then need them: they come first.
- **M5.G1 needs every earlier gate:** nothing ships before the director has played it all.

## When something is wrong in another lane

Don't fix someone else's claimed work in progress. Note it in your done record (`--open`) or tell the
owner; a red check caused by another card is that card's to fix. Main must stay green: if your push
broke it, fixing it is your next commit.
