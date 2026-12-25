// `pnpm balance [--seeds 50] [--players guardian,careless,random] [--limit 36000] [--json]` (card M1.D1,
// docs/systems/scripted.md#pnpm-balance): each scripted player crosses the sample causeway with its encounter over
// many seeds, the runs spread over the machine's cores, and a table prints what the design measures
// (docs/game/16-design-guidance.md#what-we-measure). It exits 1 when a player misses its aim. The simulation's
// TypeScript loads through tsx, as the e2e replay does (the game's content is JSON imported without attributes).
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const SAMPLE = '../../packages/game-core/src/golden/sample.ts';
const MEASURE = '../../packages/game-core/src/scripted/measure.ts';

/** The aims a run of `pnpm balance` holds (card M1.D1): a share of the runs that clear, per player. */
const AIMS = {
  guardian: { cleared: (v) => v >= 0.9, text: 'clears ≥ 90 %' },
  careless: { cleared: (v) => v < 0.6, text: 'clears < 60 %' },
};

if (process.argv[2] === '--worker') {
  // A worker: measures each job it is sent ({ player, seed, limit }) and sends the measure back.
  const { measureSample } = await tsImport(SAMPLE, import.meta.url);
  process.on('message', (job) => {
    if (job === 'done') process.exit(0);
    process.send({ player: job.player, measure: measureSample(job.player, job.seed, job.limit) });
  });
  process.send('ready');
} else {
  await main();
}

function option(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

async function main() {
  const seeds = Number(option('seeds', '50'));
  const limit = Number(option('limit', '36000'));
  const players = option('players', 'guardian,careless,random').split(',');
  const json = process.argv.includes('--json');
  const { PLAYERS } = await tsImport(SAMPLE, import.meta.url);
  const { balanceRow } = await tsImport(MEASURE, import.meta.url);
  for (const p of players) {
    if (!(p in PLAYERS)) {
      console.error(`balance: no player ${p} (${Object.keys(PLAYERS).join(', ')})`);
      process.exit(2);
    }
  }

  const jobs = players.flatMap((player) =>
    Array.from({ length: seeds }, (_, i) => ({ player, seed: `balance-${i + 1}`, limit })),
  );
  const started = Date.now();
  const results = await runAll(jobs, Math.max(1, Math.min(availableParallelism() - 1, jobs.length)));
  const rows = players.map((player) => ({
    player,
    row: balanceRow(results.filter((r) => r.player === player).map((r) => r.measure)),
  }));
  const seconds = ((Date.now() - started) / 1000).toFixed(0);

  if (json) {
    console.log(JSON.stringify({ seeds, limit, rows, runs: results }, null, 2));
  } else {
    console.log(
      `The sample causeway, ${seeds} seeds per player, at most ${limit} steps a run (${seconds} s):\n`,
    );
    printTable(rows);
  }
  let missed = false;
  for (const { player, row } of rows) {
    const aim = AIMS[player];
    if (!aim) continue;
    const met = aim.cleared(row.cleared);
    missed ||= !met;
    if (!json) console.log(`${met ? '✔' : '✘'} ${player} ${aim.text}: ${pct(row.cleared)}`);
  }
  process.exit(missed ? 1 : 0);
}

/** Runs every job on `n` forked workers, each loading the simulation once. */
function runAll(jobs, n) {
  const results = [];
  let next = 0;
  return new Promise((resolve, reject) => {
    let live = n;
    for (let k = 0; k < n; k++) {
      const child = fork(fileURLToPath(import.meta.url), ['--worker'], {
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      });
      const feed = () => child.send(next < jobs.length ? jobs[next++] : 'done');
      child.on('message', (message) => {
        if (message !== 'ready') {
          results.push(message);
          if (process.stderr.isTTY) process.stderr.write(`\r${results.length}/${jobs.length} runs`);
        }
        feed();
      });
      child.on('exit', (code) => {
        if (code !== 0) reject(new Error(`balance: a worker exited with ${code}`));
        else if (--live === 0) {
          if (process.stderr.isTTY) process.stderr.write('\r');
          resolve(results);
        }
      });
    }
  });
}

function pct(v) {
  return Number.isFinite(v) ? `${Math.round(v * 100)} %` : '–';
}

function num(v, digits = 0) {
  return Number.isFinite(v) ? v.toFixed(digits) : '–';
}

function printTable(rows) {
  const head = [
    'player',
    'runs',
    'cleared',
    'completed',
    'fallen',
    'time (s)',
    'damage taken',
    'lowest vitality',
    'worst',
    'marks/min',
    'lifts',
    'zones broken',
    'outside Wake',
    'recalls',
  ];
  const body = rows.map(({ player, row }) => [
    player,
    String(row.runs),
    pct(row.cleared),
    pct(row.completed),
    pct(row.fallen),
    num(row.medianSeconds),
    num(row.damageTaken),
    pct(row.lowestVitality),
    pct(row.worstVitality),
    num(row.marksPerMinute, 1),
    num(row.lifted, 2),
    num(row.zonesBroken, 2),
    pct(row.outside),
    num(row.recalls, 2),
  ]);
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)));
  const line = (cells) =>
    `| ${cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join(' | ')} |`;
  console.log(line(head));
  console.log(`| ${widths.map((w, i) => (i === 0 ? '-'.repeat(w) : `${'-'.repeat(w - 1)}:`)).join(' | ')} |`);
  for (const r of body) console.log(line(r));
  console.log(
    "\ncleared: completed with no zone broken · time: the median completed run · lowest vitality: the colossus's least, the mean (worst: of all runs) · outside Wake: the share of steps · recalls: the mean per run\n",
  );
}
