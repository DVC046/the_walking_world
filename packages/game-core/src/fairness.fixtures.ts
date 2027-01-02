// Fairness over thousands of seeds (card M3.A6, docs/game/07-fairness.md, slow tier; not exported from the package):
// the colossus's feet on the path it really walks, bends rounded, and scripted runs that hold the floors at every step.
// The work is cut into `SHARDS` files (`fairness*.slow.test.ts`) so Vitest plays them on several cores at once.

import {
  BIG_AREA,
  type Colossus,
  MAX_HIT_DAMAGE,
  MIN_BIG_WARNING_STEPS,
  MIN_SPAWN_DISTANCE,
  MIN_WARNING_STEPS,
  STEPS_PER_SECOND,
} from '@ww/shared/schemas';
import { assembleMap, blockedAt, type WalkMap } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { inShape, type Shape } from './attack/shape';
import { gaitOf, lastLanding } from './colossus/gait';
import { type Pose, pathFor, placeAt, poseAt } from './colossus/path';
import { GAME_CONTENT, PLAYERS, SAMPLE_START } from './golden/sample';
import { JOURNEY_WORLD } from './journey/journey.fixtures';
import { MAX_MOVE_PER_STEP, overlapsBlocked } from './move/collide';
import type { PlayerName } from './scripted';
import { step } from './step';
import { createWorld } from './world';

/** The files the work is cut into. */
export const SHARDS = 6;
/** Seeds of each map whose walked path is checked, and scripted runs. */
export const MAP_SEEDS = 5000;
export const RUNS = 500;
/** A player who follows the colossus plays to the map's end; the random one for two minutes. */
const LIMIT = 36_000;
const RANDOM_LIMIT = 2 * 60 * STEPS_PER_SECOND;
const PLAYERS_IN_TURN: readonly PlayerName[] = ['guardian', 'follower', 'careless', 'random'];

const wayfarer = GAME_CONTENT.wayfarers[SAMPLE_START.wayfarer];
const colossus = GAME_CONTENT.colossi[SAMPLE_START.colossus];
if (!wayfarer || !colossus) throw new Error('fairness: no wayfarer or colossus');
const MAPS = Object.values(JOURNEY_WORLD.maps).sort((a, b) => (a.id < b.id ? -1 : 1));

/** A map of the data on a seed (the same seeds as worldgen's `fairness.slow.test.ts`), or a throw with its problems. */
function mapOn(index: number, seed: number): WalkMap {
  const def = MAPS[index];
  if (!def) throw new Error(`no map ${index}`);
  const built = assembleMap({
    map: def,
    modules: JOURNEY_WORLD.modules,
    seed: `fair/${seed}`,
    wayfarer,
    colossus,
  });
  if (!built.map || built.problems.length)
    throw new Error(`${def.id} seed ${seed}: ${built.problems.join('; ')}`);
  return built.map;
}

const pose: Pose = { x: 0, z: 0, heading: 0 };
const spot = { x: 0, z: 0 };

/**
 * Where the colossus stands on the path it walks (`pathFor`, bends rounded): its centre every 0.25 m and every foot
 * where the gait plants it, from before the start to past the end, never on a blocked cell. A foot beyond the map's
 * south or north edge (walking in and out) is not checked, as worldgen's own check.
 */
export function walkedProblems(map: WalkMap, def: Colossus): string[] {
  const path = pathFor(map.route, def);
  const gait = gaitOf(def);
  const out: string[] = [];
  const inside = (z: number) => z >= 0 && z < map.height;
  for (let d = 0; d <= path.length; d += 0.25) {
    poseAt(path, d, pose);
    if (inside(pose.z) && blockedAt(map, pose.x, pose.z))
      out.push(`the centre at ${d.toFixed(2)} m (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)})`);
  }
  def.feet.forEach((foot, i) => {
    for (
      let landing = lastLanding(gait, i, 0);
      landing <= path.length + gait.stride;
      landing += gait.stride
    ) {
      placeAt(poseAt(path, landing + gait.stance / 2, pose), foot.x, foot.z, spot);
      if (inside(spot.z) && blockedAt(map, spot.x, spot.z))
        out.push(`foot ${i} landing at ${landing.toFixed(2)} m (${spot.x.toFixed(2)}, ${spot.z.toFixed(2)})`);
    }
  });
  return out;
}

/** What a scripted run found against the floors; every list empty is a fair run. */
export interface RunTally {
  readonly about: string;
  readonly end: string;
  readonly hits: number;
  readonly spawns: number;
  readonly problems: string[];
}

/**
 * Run `n`: map `n` mod the maps on seed `n`, played by the players in turn. At every step: no hit on the Wayfarer without its
 * attack's warning shown long enough before, in the shown area, under the cap; no Hollow enters within 14 m of the
 * Wayfarer; the Wayfarer never inside a wall, and a player who follows never lost from the colossus (stuck); every
 * player but the random one sees the colossus walk to its route's end (never blocked) or the map end, completed or
 * fallen.
 */
export function fairRun(n: number): RunTally {
  const index = n % MAPS.length;
  const player = PLAYERS_IN_TURN[Math.floor(n / MAPS.length) % PLAYERS_IN_TURN.length] as PlayerName;
  const map = mapOn(index, n);
  const def = MAPS[index];
  const seed = `fair-run/${n}`;
  const about = `run ${n}: ${def?.id}, ${player}`;
  const world = createWorld({
    map: { ...map, encounter: def?.encounter },
    content: GAME_CONTENT,
    seed,
    start: SAMPLE_START,
  });
  const play = PLAYERS[player](seed);
  // The guardian and the follower keep by the colossus; the careless player shies from pursuers but plays on to the end.
  const follows = player === 'guardian' || player === 'follower';
  const toEnd = player !== 'random';
  const limit = toEnd ? LIMIT : RANDOM_LIMIT;
  const lost2 = world.colossusDef.wake.lost ** 2;
  const near2 = (MIN_SPAWN_DISTANCE - MAX_MOVE_PER_STEP) ** 2;
  const shown = new Map<number, { step: number; shape: Shape }>();
  const problems: string[] = [];
  const w = world.wayfarer;
  const c = world.colossus;
  let hits = 0;
  let spawns = 0;
  const note = (what: string) => {
    if (problems.length < 5) problems.push(`${about}, step ${world.step}: ${what}`);
  };
  // A careless player far from the colossus at the end keeps it waiting there: the run is over when it arrives.
  while (world.step < limit && !world.ended && !(c.arrived && !follows)) {
    step(world, play(world));
    for (const e of world.events) {
      if (e.type === 'warned' && e.shape) shown.set(e.subject ?? -1, { step: e.step, shape: e.shape });
      else if (e.type === 'hollow_spawned') {
        spawns++;
        if ((e.x - w.x) ** 2 + (e.z - w.z) ** 2 < near2)
          note(`${e.ref} entered ${Math.hypot(e.x - w.x, e.z - w.z).toFixed(1)} m from the Wayfarer`);
      }
    }
    for (const e of world.events) {
      if (e.type !== 'wayfarer_hurt') continue;
      hits++;
      const warning = shown.get(e.subject ?? -1);
      if (!warning) {
        note(`a hit by attack ${e.subject} (${e.ref}) with no warning`);
        continue;
      }
      const r = warning.shape.kind === 'line' ? warning.shape.width / 2 : warning.shape.radius;
      const floor = r > BIG_AREA ? MIN_BIG_WARNING_STEPS : MIN_WARNING_STEPS;
      if (e.step - warning.step < floor)
        note(`attack ${e.subject} (${e.ref}) warned ${e.step - warning.step} steps`);
      if (!inShape(warning.shape, e.x, e.z)) note(`attack ${e.subject} (${e.ref}) hit outside its shape`);
      if ((e.amount ?? 0) > MAX_HIT_DAMAGE) note(`attack ${e.subject} (${e.ref}) took ${e.amount}`);
    }
    if (overlapsBlocked(map, w.x, w.z, world.wayfarerDef.radius)) note(`the Wayfarer is inside a wall`);
    if (follows && (w.x - c.x) ** 2 + (w.z - c.z) ** 2 > lost2)
      note(`the Wayfarer is lost from the colossus`);
  }
  const end = world.objective.summary?.outcome ?? 'unfinished';
  if (toEnd && !world.ended && !c.arrived)
    note(`the colossus did not reach its end in ${limit} steps (the colossus at ${c.distance.toFixed(1)} m)`);
  return { about, end, hits, spawns, problems };
}

/** One file's share of the work: every `SHARDS`-th map seed of each map, every `SHARDS`-th run. */
export function fairnessShard(shard: number): void {
  describe(`fairness over thousands of seeds, shard ${shard + 1} of ${SHARDS}`, () => {
    for (const [index, def] of MAPS.entries())
      it(`${def.id}: the colossus's feet on its walked path, never on a blocked cell`, {
        timeout: 1_200_000,
      }, () => {
        const failed: string[] = [];
        for (let seed = shard; seed < MAP_SEEDS; seed += SHARDS) {
          const found = walkedProblems(mapOn(index, seed), colossus as Colossus);
          if (found.length) failed.push(`seed ${seed}: ${found.slice(0, 4).join(', ')}`);
        }
        expect(failed).toEqual([]);
      });

    it('scripted runs hold the floors: warned hits, far spawns, nobody stuck, the colossus never blocked', {
      timeout: 1_800_000,
    }, () => {
      const tallies: RunTally[] = [];
      for (let n = shard; n < RUNS; n += SHARDS) tallies.push(fairRun(n));
      expect(tallies.flatMap((t) => t.problems)).toEqual([]);
      // Not vacuous: Hollow came and hit.
      expect(tallies.reduce((a, t) => a + t.spawns, 0)).toBeGreaterThan(tallies.length * 10);
      expect(tallies.reduce((a, t) => a + t.hits, 0)).toBeGreaterThan(0);
    });
  });
}
