// What a scripted player's run measured (card M1.D1, docs/systems/scripted.md, the aims:
// docs/game/16-design-guidance.md#what-we-measure): a map played to its end or a step limit, read from the events and
// the state after every step, and a table row over many seeds. `pnpm balance` prints the rows; the slow tests hold them.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { createLog, encodeLog, recordFrame } from '../log';
import type { MapFall } from '../objective/state';
import { step } from '../step';
import { createWorld, type World, type WorldOptions } from '../world';
import type { Player } from './players';

/** How a measured run ended: as the map's summary says, or unfinished at the step limit. */
export type RunEnd = 'completed' | 'fallen' | 'unfinished';

export interface RunMeasure {
  readonly seed: string;
  readonly end: RunEnd;
  /** What fell, for a fallen map. */
  readonly fell?: MapFall;
  /** Completed with the colossus whole: no zone broke on the way (the clear the balance aims at). */
  readonly cleared: boolean;
  readonly steps: number;
  /** The damage the Wayfarer took, all blows summed. */
  readonly damageTaken: number;
  /** The colossus's least vitality on the way, as a share of its most (0..1). */
  readonly lowestVitality: number;
  /** Marks placed. */
  readonly marks: number;
  /** Times the colossus lifted the fallen Wayfarer. */
  readonly lifted: number;
  readonly zonesBroken: number;
  readonly defeated: number;
  /** The share of steps the Wayfarer spent outside the Wake (0..1). */
  readonly outside: number;
  /** Recalls used (`world.recall.count`). */
  readonly recalls: number;
  /** The share of steps with no Hollow within `FIGHT_NEAR` of the Wayfarer or the colossus (0..1). */
  readonly quiet: number;
  /** Marks placed in a fight (a step that is not quiet). */
  readonly fightMarks: number;
}

/** A Hollow this close to the Wayfarer or the colossus makes a step a fight, in world units (16-design-guidance.md). */
export const FIGHT_NEAR = 20;

/** Whether a living Hollow is within `FIGHT_NEAR` of the Wayfarer or the colossus. */
export function inFight(world: World): boolean {
  const t = world.hollow.table;
  const w = world.wayfarer;
  const c = world.colossus;
  const near2 = FIGHT_NEAR * FIGHT_NEAR;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const x = t.x[i] ?? 0;
    const z = t.z[i] ?? 0;
    if ((x - w.x) ** 2 + (z - w.z) ** 2 <= near2 || (x - c.x) ** 2 + (z - c.z) ** 2 <= near2) return true;
  }
  return false;
}

export interface PlayOut {
  readonly measure: RunMeasure;
  readonly world: World;
  /** The input log's text: it replays with `run` to the world's hash. */
  readonly log: string;
}

/** Plays a player step by step (as the client does) until the map ends or `limit` steps, measuring as it goes. */
export function playOut(options: WorldOptions, player: Player, limit: number): PlayOut {
  const world = createWorld(options);
  const log = createLog();
  const c = world.colossus;
  const wake2 = world.colossusDef.wake.radius ** 2;
  let damageTaken = 0;
  let marks = 0;
  let zonesBroken = 0;
  let outside = 0;
  let quiet = 0;
  let fightMarks = 0;
  let lowest = c.vitality;
  while (world.step < limit && !world.ended) {
    const frame = player(world);
    recordFrame(log, frame);
    step(world, frame);
    const fight = inFight(world);
    if (!fight) quiet++;
    for (const e of world.events) {
      if (e.type === 'wayfarer_hurt') damageTaken += e.amount ?? 0;
      else if (e.type === 'mark_placed') {
        marks++;
        if (fight) fightMarks++;
      } else if (e.type === 'zone_broken') zonesBroken++;
    }
    if (c.vitality < lowest) lowest = c.vitality;
    const w = world.wayfarer;
    if ((w.x - c.x) ** 2 + (w.z - c.z) ** 2 > wake2) outside++;
  }
  const summary = world.objective.summary;
  const end: RunEnd = summary?.outcome ?? 'unfinished';
  const measure: RunMeasure = {
    seed: world.seed,
    end,
    ...(summary?.fell === undefined ? {} : { fell: summary.fell }),
    cleared: end === 'completed' && zonesBroken === 0,
    steps: world.step,
    damageTaken,
    lowestVitality: c.maxVitality > 0 ? lowest / c.maxVitality : 0,
    marks,
    lifted: world.objective.lifted,
    zonesBroken,
    defeated: world.objective.defeated,
    outside: world.step > 0 ? outside / world.step : 0,
    recalls: world.recall.count,
    quiet: world.step > 0 ? quiet / world.step : 0,
    fightMarks,
  };
  return { measure, world, log: encodeLog(log) };
}

/** One player's runs over many seeds, as a row of the balance table. */
export interface BalanceRow {
  readonly runs: number;
  /** Shares of the runs (0..1). */
  readonly completed: number;
  readonly cleared: number;
  readonly fallen: number;
  /** The median length of the completed runs, in seconds (NaN when none completed). */
  readonly medianSeconds: number;
  /** The Wayfarer's damage taken, the mean per run. */
  readonly damageTaken: number;
  /** The colossus's least vitality, the mean over the runs and the least of all (shares). */
  readonly lowestVitality: number;
  readonly worstVitality: number;
  /** All marks over all the minutes played. */
  readonly marksPerMinute: number;
  /** Means per run. */
  readonly lifted: number;
  readonly zonesBroken: number;
  readonly outside: number;
  readonly recalls: number;
  /** The quiet share of the steps, the mean per run. */
  readonly quiet: number;
  /** Marks in a fight over all the minutes of fighting (the aim: ≥ 3). */
  readonly fightMarksPerMinute: number;
}

function mean(values: readonly number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : Number.NaN;
}

function median(values: readonly number[]): number {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

export function balanceRow(runs: readonly RunMeasure[]): BalanceRow {
  const share = (test: (m: RunMeasure) => boolean) =>
    runs.length ? runs.filter(test).length / runs.length : 0;
  const minutes = runs.reduce((a, m) => a + m.steps, 0) / STEPS_PER_SECOND / 60;
  const fightMinutes = runs.reduce((a, m) => a + m.steps * (1 - m.quiet), 0) / STEPS_PER_SECOND / 60;
  return {
    runs: runs.length,
    completed: share((m) => m.end === 'completed'),
    cleared: share((m) => m.cleared),
    fallen: share((m) => m.end === 'fallen'),
    medianSeconds: median(runs.filter((m) => m.end === 'completed').map((m) => m.steps / STEPS_PER_SECOND)),
    damageTaken: mean(runs.map((m) => m.damageTaken)),
    lowestVitality: mean(runs.map((m) => m.lowestVitality)),
    worstVitality: runs.length ? Math.min(...runs.map((m) => m.lowestVitality)) : Number.NaN,
    marksPerMinute: minutes > 0 ? runs.reduce((a, m) => a + m.marks, 0) / minutes : 0,
    lifted: mean(runs.map((m) => m.lifted)),
    zonesBroken: mean(runs.map((m) => m.zonesBroken)),
    outside: mean(runs.map((m) => m.outside)),
    recalls: mean(runs.map((m) => m.recalls)),
    quiet: mean(runs.map((m) => m.quiet)),
    fightMarksPerMinute: fightMinutes > 0 ? runs.reduce((a, m) => a + m.fightMarks, 0) / fightMinutes : 0,
  };
}
