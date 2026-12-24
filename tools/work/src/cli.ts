// `pnpm work` — the work board for parallel users on main (docs/project/collaboration.md).
//
//   pnpm work                      the board: the current milestone, what is free, who has what, open notes
//   pnpm work next [--lane B]      the best free card for you, with its read set and budget
//   pnpm work show <id>            one card, its status, its read set and its notes
//   pnpm work claim <id>           claim it: a commit with work/claims/<id>.md, pushed at once (the lock)
//   pnpm work release <id>         give a claim back
//   pnpm work done <id> --summary "…" [--open "…"]   record it done (work/done/<id>.md) with its
//                                  changelog line (the summary, ≤ 500 characters), pushed
//   pnpm work mine                 your claims
//   pnpm work check                validate every card (also a test in tools/validation)
//   pnpm work all                  every milestone, not only the current one
// Talking (work/notes/<id>.md, pushed at once):
//   pnpm work ask <name|all> "…" [--card <id>]     a question, open until someone replies
//   pnpm work wait <your card> --on <card|name> "…" your card waits; open until replied or that card is done
//   pnpm work note <card> "…" [--to <name>]        information on a card
//   pnpm work reply <note> "…" · resolve <note>    answer or close a question or a wait
//   pnpm work inbox [--since <rev>]                what is for you (`pnpm sync` prints it)
// The same card twice (docs/project/collaboration.md#the-same-card-twice):
//   pnpm work guard [--base <rev>] the pre-push check: commits name only cards you hold or done ones
//   pnpm work share <id> <name>    let someone else commit on your card too
//   pnpm work park <id>            set your unpushed commits on a card aside (.work/parked, local)
//   pnpm work unpark <id>          put them back once the card is yours
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Card, checkCards, globsOverlap, SIZE_BUDGET_KTOK } from './cards.ts';
import { identity } from './env.ts';
import {
  addedFiles,
  claimsAt,
  git,
  hasRemote,
  lastCommitFor,
  outgoingCommits,
  rebaseInProgress,
  tryGit,
} from './git.ts';
import { cardScopes, checkOutgoing, lostClaims } from './guard.ts';
import {
  CARD_ID,
  concerns,
  formatNote,
  holds,
  isOpen,
  loadNotes,
  type Me,
  type Note,
  newNoteId,
} from './notes.ts';
import { measureReadSet, tokens } from './read-set.ts';
import { type Board, currentMilestone, loadBoard, readyCards, statusOf, writeRecord } from './state.ts';
import { appendLine, CHANGELOG, changelogLine, MARKABLE_DOCS, SUMMARY_MAX, staleMarks } from './tracking.ts';

// WORK_ROOT points the board at another clone (the tests' scratch clones); by default, this repo.
const ROOT = process.env.WORK_ROOT
  ? resolve(process.env.WORK_ROOT)
  : resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const STALE_HOURS = 72;
const ORIENT_KTOK = 15;

const args = process.argv.slice(2);
const command = args[0] && !args[0].startsWith('--') ? args.shift() : 'board';
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const has = (name: string) => args.includes(`--${name}`);
const SWITCHES = new Set(['--take-over', '--force', '--quiet']);
/** The arguments that are not flags or flag values. */
const pos = args.filter(
  (a, i) => !a.startsWith('--') && !(args[i - 1]?.startsWith('--') && !SWITCHES.has(args[i - 1] as string)),
);

const ICON = { done: '☑', claimed: '▶', held: '‖', ready: '☐', blocked: '·' } as const;

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

function ago(seconds: number): string {
  const h = (Date.now() / 1000 - seconds) / 3600;
  return h < 1
    ? `${Math.max(1, Math.round(h * 60))}m ago`
    : h < 48
      ? `${Math.round(h)}h ago`
      : `${Math.round(h / 24)}d ago`;
}

function sharedWith(board: Board, id: string): string {
  return board.claims.get(id)?.fields.with ?? '';
}

function claimAge(board: Board, id: string): { label: string; stale: boolean } {
  const claim = board.claims.get(id);
  if (!claim) return { label: '', stale: false };
  const since = Date.parse(claim.fields.since ?? '') / 1000;
  const last = Math.max(lastCommitFor(ROOT, id) ?? 0, Number.isFinite(since) ? since : 0);
  const stale = last > 0 && Date.now() / 1000 - last > STALE_HOURS * 3600;
  const shared = sharedWith(board, id);
  return {
    label: `${claim.by}${shared ? ` + ${shared}` : ''}${last ? `, active ${ago(last)}` : ''}${stale ? ' — STALE' : ''}`,
    stale,
  };
}

function row(board: Board, card: Card, notes: readonly Note[] = []): string {
  const status = statusOf(board, card.id);
  let detail = '';
  if (status === 'claimed') {
    detail = claimAge(board, card.id).label;
    const waits = notes.filter((n) => n.kind === 'wait' && n.card === card.id && isOpen(n, notes, board));
    if (waits.length) detail += `  ⏸ waits on ${waits.map((n) => n.on).join(', ')}`;
    const questions = notes.filter(
      (n) => n.kind === 'question' && n.card === card.id && isOpen(n, notes, board),
    );
    if (questions.length) detail += `  ? ${questions.length} open`;
  } else if (status === 'done') detail = board.done.get(card.id)?.by ?? '';
  else if (status === 'held') detail = `on hold: ${card.hold}`;
  else if (status === 'blocked') detail = `needs ${card.needs.filter((n) => !board.done.has(n)).join(', ')}`;
  const title = card.title.length > 52 ? `${card.title.slice(0, 51)}…` : card.title;
  return `  ${ICON[status]} ${card.id.padEnd(7)} ${title.padEnd(53)} ${card.lane} ${card.size}  ${detail}`;
}

function printBoard(board: Board, all: boolean): void {
  const me = identity(ROOT);
  const notes = loadNotes(ROOT);
  const head = tryGit(ROOT, ['log', '-1', '--format=%h %cr']).out;
  console.log(
    `The Walking World · work board · you: ${me.name || '(set DEV_NAME in .env)'} · slot ${me.slot}${me.lane ? ` · lane ${me.lane}` : ''} · main @ ${head}`,
  );
  const current = currentMilestone(board);
  const shown = all
    ? board.milestones
    : board.milestones.filter((m) => current && m.number <= current.number + 1 && m.number >= current.number);
  for (const m of shown) {
    const done = m.cards.filter((c) => board.done.has(c.id)).length;
    const claimed = m.cards.filter((c) => board.claims.has(c.id)).length;
    console.log(
      `\nM${m.number} · ${m.name} (${m.part}) — ${done}/${m.cards.length} done, ${claimed} in progress`,
    );
    const cards = all || m === current ? m.cards : m.cards.filter((c) => statusOf(board, c.id) !== 'blocked');
    for (const c of cards) console.log(row(board, c, notes));
    if (m !== current && !all)
      console.log('  (only cards whose needs are met; `pnpm work all` lists the rest)');
  }
  // The first five, and how many more are free: a cut list once read as "the rest are not free".
  const ready = readyCards(board, me.lane);
  const free = ready.slice(0, 5);
  const more = ready.length > free.length ? ` and ${ready.length - free.length} more` : '';
  console.log(
    `\nFree now${me.lane ? ` (lane ${me.lane} first)` : ''}: ${free.map((c) => c.id).join(', ') || 'nothing — see the claimed cards'}${more}`,
  );
  const held = [...board.cards.values()].filter((c) => statusOf(board, c.id) === 'held');
  if (held.length)
    console.log(`On hold: ${held.map((c) => c.id).join(', ')} (\`pnpm work show <id>\` says why)`);
  const open = notes.filter((n) => isOpen(n, notes, board));
  if (open.length) {
    console.log(`\nOpen questions and waits (${open.length}; answer with \`pnpm work reply <id> "…"\`):`);
    for (const n of open.slice(-8)) console.log(`  ${formatNote(n, Date.now(), 100)}`);
  }
  console.log('Next: `pnpm work next` · `pnpm work show <id>` · `pnpm work claim <id>` · `pnpm work inbox`');
}

function printCard(board: Board, card: Card): void {
  const status = statusOf(board, card.id);
  console.log(
    `${card.id} · ${card.title}   [${status}${status === 'claimed' ? `: ${claimAge(board, card.id).label}` : ''}]`,
  );
  console.log(
    `  lane ${card.lane} · size ${card.size} (session budget ≈ ${SIZE_BUDGET_KTOK[card.size]}k tokens) · ${card.file}:${card.line}`,
  );
  console.log(
    `  needs: ${card.needs.map((n) => `${n}${board.done.has(n) ? ' ☑' : ' ☐'}`).join(', ') || '—'}`,
  );
  if (card.hold) console.log(`  on hold: ${card.hold}`);
  console.log(`  touches: ${card.touches.join(', ')}`);
  console.log(`  do: ${card.do}`);
  console.log(`  done when: ${card.doneWhen}`);
  const items = measureReadSet(ROOT, card.read);
  const total = items.reduce((s, i) => s + i.bytes, 0);
  console.log(
    `  read set (≈ ${tokens(total).toLocaleString('en')} tokens; orientation budget ${ORIENT_KTOK}k with the auto-loaded docs):`,
  );
  for (const i of items)
    console.log(
      `    ${i.missing ? '✖ missing' : `${tokens(i.bytes).toLocaleString('en').padStart(6)} tok`}  ${i.ref}`,
    );
  const overlaps = [...board.claims.keys()]
    .filter((id) => id !== card.id)
    .map((id) => board.cards.get(id))
    .filter((c): c is Card => !!c && c.touches.some((a) => card.touches.some((b) => globsOverlap(a, b))));
  for (const o of overlaps)
    console.log(
      `  ⚠ overlaps ${o.id} (claimed by ${board.claims.get(o.id)?.by}): coordinate on shared files (\`pnpm work ask ${board.claims.get(o.id)?.by} "…" --card ${card.id}\`)`,
    );
  const notes = loadNotes(ROOT);
  const thread = notes.filter((n) => n.card === card.id || n.on === card.id);
  if (thread.length) console.log('  notes:');
  for (const n of thread) console.log(`    ${formatNote(n)}${isOpen(n, notes, board) ? '  [open]' : ''}`);
}

function requireCard(board: Board, id: string | undefined): Card {
  if (!id) fail('which card? e.g. `pnpm work show M0.A1`');
  const card = board.cards.get(id);
  if (!card) fail(`no card ${id} in docs/milestones`);
  return card;
}

function requireMe(): Me {
  const me = identity(ROOT);
  if (!me.name) fail('set DEV_NAME (and DEV_SLOT) in .env first: claims carry your handle');
  return { name: me.name, slot: me.slot };
}

/** Pulls main (rebase, autostash). Stops on a conflict without touching the user's work. */
function sync(): void {
  if (!hasRemote(ROOT)) return;
  const r = tryGit(ROOT, ['pull', '--rebase', '--autostash', 'origin', 'main']);
  if (!r.ok)
    fail(
      `git pull --rebase failed; resolve it (docs/project/collaboration.md#conflicts) and retry.\n${r.out}`,
    );
}

/** Takes back the record commit just made (HEAD): the paths return to what main has. */
function undoRecord(paths: string[]): void {
  git(ROOT, ['reset', '--soft', 'HEAD~1']);
  git(ROOT, ['restore', '--staged', '--', ...paths]);
  for (const p of paths) {
    if (tryGit(ROOT, ['cat-file', '-e', `HEAD:${p}`]).ok) git(ROOT, ['checkout', 'HEAD', '--', p]);
    else rmSync(join(ROOT, p), { force: true });
  }
}

/**
 * Commits exactly the given paths and pushes; the record counts only once it is on main. A rejected
 * push is rebased and retried; a conflict on the record means someone was faster, and `verify`
 * re-checks the board the record now lands on. Whatever fails, the record commit is taken back.
 */
function commitAndPush(paths: string[], message: string, verify?: (board: Board) => string | null): void {
  git(ROOT, ['add', '--all', '--', ...paths]);
  git(ROOT, ['commit', '-m', message, '--only', '--', ...paths]);
  if (!hasRemote(ROOT)) return;
  let last = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const pushed = tryGit(ROOT, ['push', 'origin', 'HEAD:main']);
    if (pushed.ok) return;
    last = pushed.out;
    const pulled = tryGit(ROOT, ['pull', '--rebase', '--autostash', 'origin', 'main']);
    if (!pulled.ok) {
      const conflict = rebaseInProgress(ROOT);
      if (conflict) tryGit(ROOT, ['rebase', '--abort']);
      undoRecord(paths);
      fail(
        conflict
          ? `someone changed the same record first (${paths.join(', ')}). Run \`pnpm work\` and pick another card.`
          : `could not reach origin; nothing was recorded.\n${pulled.out}`,
      );
    }
    const problem = verify?.(loadBoard(ROOT));
    if (problem) {
      undoRecord(paths);
      fail(`${problem}; nothing was recorded.`);
    }
  }
  undoRecord(paths);
  fail(`the push was refused three times; nothing was recorded.\n${last}`);
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function short(text: string): string {
  const t = oneLine(text);
  return t.length > 60 ? `${t.slice(0, 59)}…` : t;
}

/** Writes one note file and pushes it at once. */
function writeNote(fields: Omit<Note, 'id' | 'by' | 'at'>, me: Me, message: string): Note {
  sync();
  const dir = join(ROOT, 'work', 'notes');
  const id = newNoteId(me.name, (candidate) => existsSync(join(dir, `${candidate}.md`)));
  const note: Note = {
    ...fields,
    id,
    by: me.name,
    at: new Date().toISOString().slice(0, 16),
    text: oneLine(fields.text),
  };
  const file = `work/notes/${id}.md`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(ROOT, file),
    writeRecord({
      id,
      kind: note.kind,
      by: note.by,
      slot: String(me.slot),
      at: note.at,
      to: note.to ?? '',
      card: note.card ?? '',
      on: note.on ?? '',
      re: note.re ?? '',
      text: note.text,
    }),
  );
  commitAndPush([file], `chore(work): ${message} (${me.name})`);
  console.log(`✔ ${formatNote(note)}`);
  return note;
}

/** For everyone: the `> ⚠ Stale …` marks sessions left in the tracking docs. */
function staleTracking(): string[] {
  const lines: string[] = [];
  for (const doc of MARKABLE_DOCS) {
    const path = join(ROOT, doc);
    if (existsSync(path))
      for (const mark of staleMarks(readFileSync(path, 'utf8'))) lines.push(`${doc}: ${mark}`);
  }
  return lines;
}

function knownPeople(board: Board, notes: readonly Note[]): Set<string> {
  return new Set([...board.claims.values(), ...board.done.values(), ...notes].map((r) => r.by));
}

/** What is for this person: lost claims, refused commits, new notes, open questions and waits. */
function inbox(board: Board, since: string | undefined): void {
  const me = identity(ROOT);
  if (!me.name) {
    console.log('✉ set DEV_NAME in .env to see the notes for you');
    return;
  }
  const notes = loadNotes(ROOT);
  const lines: string[] = [];
  if (since) {
    for (const l of lostClaims(claimsAt(ROOT, since), board, me))
      lines.push(
        `⚠ your claim on ${l.card} changed: ${l.now}. Stop and talk (docs/project/collaboration.md#the-same-card-twice)`,
      );
  }
  if (tryGit(ROOT, ['rev-parse', '--verify', '--quiet', 'origin/main']).ok) {
    for (const p of checkOutgoing(board, outgoingCommits(ROOT, 'origin/main'), me))
      lines.push(
        `⚠ unpushed ${p.commit.hash.slice(0, 7)} "${p.commit.subject}": ${p.problem}; the push will be refused (\`pnpm work park ${p.card}\`)`,
      );
  }
  const fresh = since
    ? new Set(addedFiles(ROOT, `${since}..HEAD`, 'work/notes').map((f) => basename(f, '.md')))
    : null;
  const recent = Date.now() - 3 * 86_400_000;
  const forMe = notes.filter((n) => concerns(n, me, notes, board));
  const news = forMe.filter((n) => (fresh ? fresh.has(n.id) : Date.parse(`${n.at}Z`) >= recent));
  const open = forMe.filter((n) => isOpen(n, notes, board) && !news.includes(n));
  if (news.length) lines.push(`✉ new for you (${news.length}):`, ...news.map((n) => `  ${formatNote(n)}`));
  if (open.length)
    lines.push(
      `open for you (${open.length}; \`pnpm work reply <id> "…"\`):`,
      ...open.map((n) => `  ${formatNote(n)}`),
    );
  if (!since) {
    const asked = notes.filter((n) => n.by === me.name && isOpen(n, notes, board));
    if (asked.length) lines.push('yours, still open:', ...asked.map((n) => `  ${formatNote(n)}`));
  }
  const stale = staleTracking();
  if (!lines.length) lines.push('✉ nothing for you on the board');
  console.log([...lines, ...stale].join('\n'));
}

const board = loadBoard(ROOT);

switch (command) {
  case 'board':
    printBoard(board, false);
    break;
  case 'all':
    printBoard(board, true);
    break;
  case 'check': {
    const problems = checkCards(board.milestones);
    for (const p of problems) console.log(`${p.file}:${p.line}  ${p.id}  ${p.problem}`);
    const orphans = [...board.claims.keys(), ...board.done.keys()].filter((id) => !board.cards.has(id));
    for (const id of orphans) console.log(`work/: a record for unknown card ${id}`);
    if (problems.length || orphans.length) process.exit(1);
    console.log(`✔ ${board.cards.size} cards in ${board.milestones.length} milestones are well formed`);
    break;
  }
  case 'next': {
    const me = identity(ROOT);
    const lane = flag('lane')?.toUpperCase() ?? me.lane;
    const [first, ...rest] = readyCards(board, lane);
    if (!first) {
      console.log(
        'Nothing is free: every open card is claimed or waits on another. Ask the user, or help review a claimed card.',
      );
      break;
    }
    printCard(board, first);
    if (rest.length)
      console.log(
        `\nAlso free: ${rest
          .slice(0, 6)
          .map((c) => `${c.id} (${c.lane})`)
          .join(', ')}`,
      );
    console.log(`\nTake it: pnpm work claim ${first.id}`);
    break;
  }
  case 'show':
    printCard(board, requireCard(board, pos[0]));
    break;
  case 'mine': {
    const me = requireMe();
    const mine = [...board.claims.values()].filter(
      (c) =>
        c.by === me.name ||
        sharedWith(board, c.task)
          .split(',')
          .map((s) => s.trim())
          .includes(me.name),
    );
    if (mine.length === 0) console.log('No claims. `pnpm work next` suggests one.');
    for (const c of mine) {
      const card = board.cards.get(c.task);
      const other = holds(board, c.task, me)
        ? ''
        : `  (held by your clone in slot ${c.fields.slot}, not this one)`;
      if (card) console.log(`${row(board, card, loadNotes(ROOT))}${other}`);
    }
    break;
  }
  case 'claim': {
    const me = requireMe();
    sync();
    const fresh = loadBoard(ROOT);
    const card = requireCard(fresh, pos[0]);
    const status = statusOf(fresh, card.id);
    if (status === 'done') fail(`${card.id} is already done`);
    if (status === 'claimed') {
      if (holds(fresh, card.id, me)) fail(`${card.id} is already yours`);
      const age = claimAge(fresh, card.id);
      const claim = fresh.claims.get(card.id);
      const twin = claim?.by === me.name ? ` in slot ${claim.fields.slot}: another clone of yours` : '';
      if (!(age.stale && has('take-over'))) {
        fail(
          `${card.id} is claimed by ${age.label}${twin}${age.stale ? ' (stale: ask the user, then `--take-over`)' : ` (\`pnpm work ask ${claim?.by} "…" --card ${card.id}\`)`}`,
        );
      }
    }
    if (status === 'held' && !has('force'))
      fail(`${card.id} is on hold: ${card.hold} (ask the user; --force to claim it anyway)`);
    if (status === 'blocked' && !has('force')) {
      fail(
        `${card.id} needs ${card.needs.filter((n) => !fresh.done.has(n)).join(', ')} first (or --force for an independent half; say so in --note)`,
      );
    }
    const file = `work/claims/${card.id}.md`;
    mkdirSync(join(ROOT, 'work', 'claims'), { recursive: true });
    writeFileSync(
      join(ROOT, file),
      writeRecord({
        task: card.id,
        title: card.title,
        by: me.name,
        slot: String(me.slot),
        since: new Date().toISOString().slice(0, 16),
        note: flag('note') ?? '',
      }),
    );
    commitAndPush([file], `chore(work): claim ${card.id} (${me.name})`, (b) =>
      b.done.has(card.id)
        ? `${card.id} was recorded done meanwhile`
        : holds(b, card.id, me)
          ? null
          : `${card.id} was claimed by ${b.claims.get(card.id)?.by ?? 'someone'} first`,
    );
    console.log(
      `✔ ${card.id} is yours. Commit as \`feat(${card.id}): …\`; finish with \`pnpm work done ${card.id} --summary "…"\`.\n`,
    );
    printCard(loadBoard(ROOT), card);
    break;
  }
  case 'release': {
    const name = requireMe().name;
    sync();
    const id = pos[0];
    const file = `work/claims/${id}.md`;
    if (!existsSync(join(ROOT, file))) fail(`no claim for ${id}`);
    const by = readFileSync(join(ROOT, file), 'utf8').match(/^by:\s*(.+)$/m)?.[1];
    if (by !== name && !has('force'))
      fail(`${id} is claimed by ${by}, not ${name} (--force to release it anyway)`);
    rmSync(join(ROOT, file));
    commitAndPush([file], `chore(work): release ${id} (${name})`);
    console.log(`✔ released ${id}`);
    break;
  }
  case 'done': {
    const name = requireMe().name;
    const summary = flag('summary');
    if (!summary) fail('say what was built: --summary "…" (one or two lines; details go to their docs)');
    if (summary.length > SUMMARY_MAX)
      fail(
        `the summary has ${summary.length} characters; keep it within ${SUMMARY_MAX}: it is the changelog line, and the details live in the systems doc`,
      );
    sync();
    const fresh = loadBoard(ROOT);
    const card = requireCard(fresh, pos[0]);
    const claim = `work/claims/${card.id}.md`;
    const record = `work/done/${card.id}.md`;
    const date = new Date().toISOString().slice(0, 10);
    mkdirSync(join(ROOT, 'work', 'done'), { recursive: true });
    writeFileSync(
      join(ROOT, record),
      writeRecord({ task: card.id, title: card.title, by: name, date, summary, open: flag('open') ?? '' }),
    );
    const changelog = join(ROOT, CHANGELOG);
    writeFileSync(
      changelog,
      appendLine(readFileSync(changelog, 'utf8'), changelogLine(date, card.id, name, summary)),
    );
    const paths = [record, CHANGELOG];
    if (existsSync(join(ROOT, claim))) {
      rmSync(join(ROOT, claim));
      paths.push(claim);
    }
    commitAndPush(paths, `chore(work): done ${card.id} (${name})`);
    const unblocked = [...fresh.cards.values()].filter(
      (c) => !c.hold && c.needs.includes(card.id) && c.needs.every((n) => n === card.id || fresh.done.has(n)),
    );
    console.log(
      `✔ ${card.id} done, its changelog line written.${unblocked.length ? ` Now free: ${unblocked.map((c) => c.id).join(', ')}` : ''}`,
    );
    break;
  }
  case 'ask': {
    const me = requireMe();
    const [to, text] = pos;
    if (!to || !text) fail('`pnpm work ask <name|all> "<question>" [--card <id>]`');
    const card = flag('card');
    if (card) requireCard(board, card);
    if (to !== 'all' && !knownPeople(board, loadNotes(ROOT)).has(to))
      console.log(`⚠ nobody named ${to} has used the board yet; asking anyway`);
    writeNote(
      { kind: 'question', to, text, ...(card ? { card } : {}) },
      me,
      `ask ${to}${card ? ` on ${card}` : ''} — ${short(text)}`,
    );
    break;
  }
  case 'wait': {
    const me = requireMe();
    const [card, text] = pos;
    const on = flag('on');
    if (!card || !on || !text) fail('`pnpm work wait <your card> --on <card|name> "<what you need>"`');
    requireCard(board, card);
    if (!holds(board, card, me)) fail(`${card} is not yours: a wait goes on a card you hold`);
    if (CARD_ID.test(on)) {
      requireCard(board, on);
      if (board.done.has(on)) fail(`${on} is already done`);
    }
    writeNote({ kind: 'wait', card, on, text }, me, `${card} waits on ${on} — ${short(text)}`);
    break;
  }
  case 'note': {
    const me = requireMe();
    const [card, text] = pos;
    if (!card || !text) fail('`pnpm work note <card> "<text>" [--to <name>]`');
    requireCard(board, card);
    const to = flag('to');
    writeNote({ kind: 'info', card, text, ...(to ? { to } : {}) }, me, `note on ${card} — ${short(text)}`);
    break;
  }
  case 'reply':
  case 'resolve': {
    const me = requireMe();
    const [id, given] = pos;
    const text = given ?? (command === 'resolve' ? 'resolved' : undefined);
    if (!id || !text) fail('`pnpm work reply <note id> "<answer>"` · `pnpm work resolve <note id>`');
    const target = loadNotes(ROOT).find((n) => n.id === id);
    if (!target) fail(`no note ${id} (\`pnpm work inbox\` lists yours)`);
    writeNote(
      { kind: 'reply', re: id, to: target.by, text, ...(target.card ? { card: target.card } : {}) },
      me,
      `${command} ${id} — ${short(text)}`,
    );
    break;
  }
  case 'inbox':
    inbox(board, flag('since'));
    break;
  case 'guard': {
    const me = identity(ROOT);
    const base = flag('base') ?? 'origin/main';
    if (!me.name) {
      console.log('pre-push: DEV_NAME is not set in .env, so the card guard is skipped');
      break;
    }
    if (!tryGit(ROOT, ['rev-parse', '--verify', '--quiet', base]).ok) break;
    const problems = checkOutgoing(board, outgoingCommits(ROOT, base), me);
    if (problems.length === 0) break;
    for (const p of problems)
      console.error(`✖ ${p.commit.hash.slice(0, 7)} ${p.commit.subject}\n    ${p.problem}`);
    console.error(
      `\nNothing was pushed: commits name only cards you hold, or done ones (docs/project/collaboration.md#the-same-card-twice).\n  free card: \`pnpm work claim <id>\` · held by someone: \`pnpm work park <id>\` and ask them; they can \`pnpm work share <id> ${me.name}\``,
    );
    process.exitCode = 1;
    break;
  }
  case 'share': {
    const me = requireMe();
    const [id, who] = pos;
    if (!id || !who) fail('`pnpm work share <your card> <name>`');
    sync();
    const fresh = loadBoard(ROOT);
    requireCard(fresh, id);
    const claim = fresh.claims.get(id);
    if (!claim || !holds(fresh, id, me)) fail(`${id} is not yours to share`);
    const shared = sharedWith(fresh, id)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const file = `work/claims/${id}.md`;
    writeFileSync(
      join(ROOT, file),
      writeRecord({ ...claim.fields, with: [...new Set([...shared, who])].join(', ') }),
    );
    commitAndPush([file], `chore(work): share ${id} with ${who} (${me.name})`);
    console.log(`✔ ${id} is shared with ${who}: their commits on it pass the guard`);
    break;
  }
  case 'park': {
    const me = requireMe();
    const card = requireCard(board, pos[0]);
    if (tryGit(ROOT, ['status', '--porcelain', '--untracked-files=no']).out)
      fail('commit or stash your changes first: park moves commits');
    const base = git(ROOT, ['merge-base', 'HEAD', 'origin/main']);
    const commits = outgoingCommits(ROOT, base);
    const parked = commits.filter((c) => cardScopes(c.subject).includes(card.id));
    if (parked.length === 0) fail(`no unpushed commits name ${card.id}`);
    const keep = commits.filter((c) => !parked.includes(c));
    const dir = join(ROOT, '.work', 'parked', card.id);
    mkdirSync(dir, { recursive: true });
    const already = readdirSync(dir).filter((f) => f.endsWith('.patch')).length;
    parked.forEach((c, i) => {
      git(ROOT, ['format-patch', '-1', c.hash, '--start-number', String(already + i + 1), '-o', dir]);
    });
    const head = git(ROOT, ['rev-parse', 'HEAD']);
    git(ROOT, ['reset', '--keep', base]);
    for (const c of keep) {
      if (!tryGit(ROOT, ['cherry-pick', c.hash]).ok) {
        tryGit(ROOT, ['cherry-pick', '--abort']);
        git(ROOT, ['reset', '--keep', head]);
        fail(
          `${c.hash.slice(0, 7)} "${c.subject}" builds on the commits to park; nothing changed (park by hand: docs/project/collaboration.md#the-same-card-twice)`,
        );
      }
    }
    console.log(
      `✔ parked ${parked.length} commit(s) of ${card.id} in .work/parked/${card.id}/ (local only; ${keep.length} other commit(s) kept). The previous HEAD was ${head.slice(0, 7)}.`,
    );
    const holder = board.claims.get(card.id)?.by;
    if (holder && holder !== me.name && !has('quiet')) {
      writeNote(
        {
          kind: 'question',
          to: holder,
          card: card.id,
          text: `I made ${parked.length} commit(s) on ${card.id} by mistake; they are parked, not pushed. Want them? \`pnpm work share ${card.id} ${me.name}\` and I push them; reply "no" and I drop them.`,
        },
        me,
        `ask ${holder} on ${card.id} — parked work`,
      );
    } else if (!holder) {
      console.log(
        `  ${card.id} is free: \`pnpm work claim ${card.id}\`, then \`pnpm work unpark ${card.id}\`.`,
      );
    }
    break;
  }
  case 'unpark': {
    const me = requireMe();
    const card = requireCard(board, pos[0]);
    const dir = join(ROOT, '.work', 'parked', card.id);
    const patches = existsSync(dir)
      ? readdirSync(dir)
          .filter((f) => f.endsWith('.patch'))
          .sort()
      : [];
    if (patches.length === 0) fail(`nothing parked for ${card.id}`);
    sync();
    if (!holds(loadBoard(ROOT), card.id, me))
      fail(
        `${card.id} is not yours yet: claim it, or ask its holder to \`pnpm work share ${card.id} ${me.name}\``,
      );
    const applied = tryGit(ROOT, ['am', '--3way', ...patches.map((p) => join(dir, p))]);
    if (!applied.ok) {
      tryGit(ROOT, ['am', '--abort']);
      fail(
        `the parked commits no longer apply on main; nothing changed (they stay in .work/parked).\n${applied.out}`,
      );
    }
    rmSync(dir, { recursive: true, force: true });
    console.log(
      `✔ ${patches.length} parked commit(s) of ${card.id} are back: check them, then \`pnpm sync && git push\``,
    );
    break;
  }
  default:
    fail(
      `unknown command "${command}" (board, next, show, claim, release, done, mine, check, all, ask, wait, note, reply, resolve, inbox, guard, share, park, unpark)`,
    );
}
