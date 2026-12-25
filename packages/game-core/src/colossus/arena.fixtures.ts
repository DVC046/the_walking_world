// The Black Gate's tests (card M3.A4b): the map built by seed from the game's modules with its script, and a run
// played to its end with what it saw. Not exported from the package (ADR 0013: test ids).
import { COLOSSI_BY_ID, MAPS_BY_ID, MODULES, WAYFARERS_BY_ID } from '@ww/game-data';
import { assembleMap } from '@ww/worldgen';
import { GAME_CONTENT, SAMPLE_START } from '../golden/sample';
import { hashWorld } from '../hash';
import { createLog, recordFrame } from '../log';
import { run } from '../run';
import type { Player } from '../scripted';
import { step } from '../step';
import { createWorld, type World, type WorldOptions } from '../world';

/** The Black Gate by `seed` (its layout and the run's), with its own script or `encounter`. */
export function blackGate(seed: string, encounter?: string): WorldOptions {
  const def = MAPS_BY_ID.the_black_gate;
  if (!def) throw new Error('no Black Gate');
  // Until the region has a gate module (M3.B2) a road stands in for the last slot.
  const gate = MODULES.some((m) => m.region === def.region && m.kind === 'route' && m.role === 'gate');
  const map = gate ? def : { ...def, slots: def.slots.map((s) => (s === 'gate' ? 'road' : s)) };
  const wayfarer = WAYFARERS_BY_ID[SAMPLE_START.wayfarer];
  const colossus = COLOSSI_BY_ID[SAMPLE_START.colossus];
  if (!wayfarer || !colossus) throw new Error('no Wayfarer or colossus');
  const built = assembleMap({ map, modules: MODULES, seed, wayfarer, colossus });
  if (!built.map) throw new Error(`the Black Gate did not build: ${built.problems.join('; ')}`);
  return {
    map: { ...built.map, encounter: encounter ?? map.encounter },
    content: GAME_CONTENT,
    seed,
    start: SAMPLE_START,
  };
}

export interface GatePlayed {
  world: World;
  /** The steps the boss entered, first roared into each phase, and fell (−1: not seen). */
  entered: number;
  roars: number[];
  fell: number;
  /** The first step the colossus stood held at its arena, and the most it walked while the boss lived. */
  held: number;
  walkedAlive: number;
  /** Roars that came while an attack of the boss's still ran (its warning, strike or rest): none, by the rule. */
  midAttack: number;
  hash: string;
  replayed: string;
}

/** Plays `options` with `player` to the map's end (or `limit` steps). */
export function playGate(options: WorldOptions, player: Player, limit: number): GatePlayed {
  const world = createWorld(options);
  const log = createLog();
  const out = { entered: -1, roars: [] as number[], fell: -1, held: -1, walkedAlive: 0, midAttack: 0 };
  let boss = -1;
  while (world.step < limit && !world.ended) {
    const frame = player(world);
    recordFrame(log, frame);
    const at = world.step;
    step(world, frame);
    for (const e of world.events) {
      if (e.type === 'elite_entered' && out.entered < 0) {
        out.entered = at;
        boss = e.subject ?? -1;
      }
      if (e.type === 'boss_roared' && e.subject === boss) {
        out.roars.push(at);
        if (world.attacks.some((a) => a.owner === boss)) out.midAttack++;
      }
      if (e.type === 'objective' && e.ref === 'boss') out.fell = at;
    }
    const c = world.colossus;
    if (out.fell < 0) out.walkedAlive = Math.max(out.walkedAlive, c.distance);
    if (out.held < 0 && c.distance === world.arena.stopAt) out.held = at;
  }
  return { ...out, world, hash: hashWorld(world), replayed: run({ ...options, log }).hash };
}
