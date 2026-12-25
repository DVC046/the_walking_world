// The dev panel's cheats (card M1.D2, docs/systems/testing.md#the-dev-panel), development builds only. A cheat changes
// the world between two steps, so a run that used one replays only with it: each is recorded with the step it took
// effect before (`CheatScript`), and `replayWithCheats` plays the log and the script together, in Node as in the
// browser, to the same hash. No three, no React, no DOM: e2e/fixtures/replay.ts imports this file.
import {
  canLand,
  fragmentsTaken,
  type InputFrame,
  type InputLog,
  logFrames,
  placeFeet,
  poseAt,
  type SimEvent,
  sendGroup,
  step,
  stream,
  type World,
} from '@ww/game-core';
import { dcos, dsin } from '@ww/shared';
import { resonatorBar } from '@ww/shared/rules/offer';

export type Cheat =
  /** The Wayfarer and the colossus take no harm while on (the Wayfarer's mercy held, both refilled each step). */
  | { readonly kind: 'god'; readonly on: boolean }
  /** A group of `count` of the map's Hollow kind `enemy` (an index into the table's kinds) on any edge. */
  | { readonly kind: 'spawn'; readonly enemy: number; readonly count: number }
  /** The encounter's phase `phase` starts now: its groups are due at once. */
  | { readonly kind: 'phase'; readonly phase: number }
  /** The colossus's core energy full. */
  | { readonly kind: 'energy' }
  /** The Wayfarer falls (no health): the core lifts it if it can spare the energy, else the map is lost (card M1.C4). */
  | { readonly kind: 'fall' }
  /** The Wayfarer brought low (`LOW_SHARE` of its health): inside the Wake the Resonance Pulse answers (card M4.C6). */
  | { readonly kind: 'low' }
  /** The colossus's core energy empty. */
  | { readonly kind: 'drain' }
  /**
   * The Wayfarer set down `metres` from the colossus (card M2.C1: the far and lost bands without the walk), ahead of it
   * first and then round it, on the first place it could land (`canLand`); none free: it stays.
   */
  | { readonly kind: 'away'; readonly metres: number }
  /**
   * The colossus at its route's end, arrived, and the Wayfarer set down beside it (card M3.C1: a map completed without
   * its walk, for the rest between maps; a boss's map still waits for its fall).
   */
  | { readonly kind: 'arrive' }
  /** The Resonator's bar filled (card M4.C1): the fragments it lacks counted taken, so the next step opens an offer. */
  | { readonly kind: 'resonate' }
  /**
   * Every Hollow on the field falls, as if struck down (card M4.C4: a boss's map won without its fight; with `phase`
   * calling the boss first, then `arrive`, the expedition completed to its ending).
   */
  | { readonly kind: 'slay' }
  /**
   * The Wayfarer set down within reach of the map's site `site` (its index in the world's list), round it on the first
   * place it could land (card M4.C5: a site reached without the walk, its channel still held; none free: it stays).
   */
  | { readonly kind: 'visit'; readonly site: number };

/** A cheat and the step it took effect before. */
export interface CheatEntry {
  readonly step: number;
  readonly cheat: Cheat;
}

/** The script's format, its first token (like the log's `w1`). */
export const CHEAT_FORMAT = 'c1';
/** A group the panel sends: as many as the encounter's cap allows. */
export const SPAWN_COUNT = 6;
/** The share of its health the Wayfarer is left with when brought low. */
export const LOW_SHARE = 0.2;

function encodeCheat(c: Cheat): string {
  switch (c.kind) {
    case 'god':
      return `god:${c.on ? 1 : 0}`;
    case 'spawn':
      return `spawn:${c.enemy}:${c.count}`;
    case 'phase':
      return `phase:${c.phase}`;
    case 'away':
      return `away:${c.metres}`;
    case 'visit':
      return `visit:${c.site}`;
    case 'energy':
    case 'fall':
    case 'low':
    case 'drain':
    case 'arrive':
    case 'resonate':
    case 'slay':
      return c.kind;
  }
}

/** The script as text: `c1` then `step:cheat` entries, comma-separated; `c1` alone for none. */
export function encodeCheats(entries: readonly CheatEntry[]): string {
  return [CHEAT_FORMAT, entries.map((e) => `${e.step}:${encodeCheat(e.cheat)}`).join(',')]
    .filter(Boolean)
    .join(' ');
}

const whole = (s: string | undefined): number => {
  const n = Number(s);
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`cheat script: "${s}" is not a whole number`);
  return n;
};

/** Reads `encodeCheats`' text back; throws on anything else. */
export function decodeCheats(text: string): CheatEntry[] {
  const [format, body = '', ...rest] = text.trim().split(' ');
  if (format !== CHEAT_FORMAT || rest.length > 0) throw new RangeError(`cheat script: not ${CHEAT_FORMAT}`);
  if (body === '') return [];
  return body.split(',').map((part) => {
    const [at, kind, a, b, ...more] = part.split(':');
    const stepAt = whole(at);
    const done = (cheat: Cheat, fields: number): CheatEntry => {
      if ([a, b].filter((f) => f !== undefined).length !== fields || more.length > 0)
        throw new RangeError(`cheat script: "${part}" has the wrong fields`);
      return { step: stepAt, cheat };
    };
    if (kind === 'god') return done({ kind, on: whole(a) === 1 }, 1);
    if (kind === 'spawn') return done({ kind, enemy: whole(a), count: whole(b) }, 2);
    if (kind === 'phase') return done({ kind, phase: whole(a) }, 1);
    if (kind === 'away') return done({ kind, metres: whole(a) }, 1);
    if (kind === 'visit') return done({ kind, site: whole(a) }, 1);
    if (
      kind === 'energy' ||
      kind === 'fall' ||
      kind === 'low' ||
      kind === 'drain' ||
      kind === 'arrive' ||
      kind === 'resonate' ||
      kind === 'slay'
    )
      return done({ kind }, 0);
    throw new RangeError(`cheat script: no cheat "${kind}"`);
  });
}

/** What the cheats hold between steps: god mode and how many were applied (each spawn names its stream). */
export interface CheatState {
  god: boolean;
  applied: number;
}

export function createCheatState(): CheatState {
  return { god: false, applied: 0 };
}

/** Applies one cheat to the world, before the step `world.step` runs. */
export function applyCheat(world: World, state: CheatState, cheat: Cheat): void {
  const n = state.applied++;
  switch (cheat.kind) {
    case 'god':
      state.god = cheat.on;
      break;
    case 'spawn':
      sendGroup(world, cheat.enemy, cheat.count, 'any', stream(world, `dev:spawn:${n}`));
      break;
    case 'phase': {
      const e = world.encounter;
      const phase = e.def?.phases[cheat.phase];
      if (!phase) break;
      e.phase = cheat.phase;
      e.next.fill(-1);
      for (let g = 0; g < phase.groups.length; g++) e.next[g] = e.clock;
      break;
    }
    case 'energy':
      world.colossus.energy = world.colossus.maxEnergy;
      break;
    case 'fall':
      if (world.wayfarer.health > 0) world.wayfarer.health = 0;
      break;
    case 'low':
      if (world.wayfarer.health > 0)
        world.wayfarer.health = Math.max(1, Math.floor(world.wayfarer.maxHealth * LOW_SHARE));
      break;
    case 'drain':
      world.colossus.energy = 0;
      break;
    case 'away':
      setAway(world, cheat.metres);
      break;
    case 'arrive':
      arrive(world);
      break;
    case 'visit': {
      const at = world.sites.list[cheat.site]?.site.at;
      if (at) setNear(world, at.x, at.z, VISIT_BESIDE, 0);
      break;
    }
    case 'slay': {
      const t = world.hollow.table;
      for (let i = 0; i < t.count; i++) if (t.used[i] === 1) t.health[i] = 0;
      break;
    }
    case 'resonate': {
      const p = world.pickups;
      if (p.fragment < 0) break;
      const bar = resonatorBar(fragmentsTaken(p));
      p.taken[p.fragment] = (p.taken[p.fragment] ?? 0) + bar.size - bar.into;
      break;
    }
  }
}

/** How far from the arrived colossus's centre the Wayfarer is set down (well inside the Wake). */
const ARRIVE_BESIDE = 6;

function arrive(world: World): void {
  const c = world.colossus;
  const path = world.colossusPath;
  c.distance = path.length;
  c.arrived = true;
  c.speed = 0;
  const pose = poseAt(path, path.length);
  c.x = pose.x;
  c.z = pose.z;
  c.heading = pose.heading;
  placeFeet(path, world.colossusDef, path.length, true, c.feet);
  setAway(world, ARRIVE_BESIDE);
}

/** Bearings tried round the colossus for `away`, from straight ahead round both sides. */
const AWAY_BEARINGS = 24;

/** How far from a visited site's centre the Wayfarer is set down: past its footprint (SITE_BLOCK, 1.5 m), within its reach (2.5 m). */
const VISIT_BESIDE = 2;

function setAway(world: World, metres: number): void {
  const c = world.colossus;
  setNear(world, c.x, c.z, metres, c.heading);
}

/** The Wayfarer set down `metres` from (cx, cz), from `heading` round both sides, on the first place it can land. */
function setNear(world: World, cx: number, cz: number, metres: number, heading: number): void {
  const w = world.wayfarer;
  if (w.health <= 0) return;
  for (let i = 0; i < AWAY_BEARINGS; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const turn = heading + side * Math.ceil(i / 2) * ((2 * Math.PI) / AWAY_BEARINGS);
    const x = cx + dsin(turn) * metres;
    const z = cz + dcos(turn) * metres;
    if (!canLand(world, x, z)) continue;
    w.x = x;
    w.z = z;
    w.vx = 0;
    w.vz = 0;
    w.kx = 0;
    w.kz = 0;
    w.knockSteps = 0;
    return;
  }
}

/** What god mode does before every step while it holds. */
export function holdCheats(world: World, state: CheatState): void {
  if (!state.god) return;
  const w = world.wayfarer;
  if (w.health > 0) {
    w.health = w.maxHealth;
    w.mercyUntil = Math.max(w.mercyUntil, world.step);
  }
  const c = world.colossus;
  if (c.vitality > 0) c.vitality = c.maxVitality;
}

/**
 * The browser's side: cheats asked for wait in a queue and take effect before the next step, recorded with it.
 * `wrap` puts this between the session and its input (the source is called once per step, before the step); it also
 * counts the events of every step, for the GameDriver's `waitFor`.
 */
export class Cheats {
  readonly state = createCheatState();
  readonly entries: CheatEntry[] = [];
  /** Events seen so far, by type. */
  readonly seen: Partial<Record<SimEvent['type'], number>> = {};
  /** Shapes drawn over the scene (rendering only: not a cheat, not recorded). */
  shapes = false;
  private readonly queue: Cheat[] = [];

  ask(cheat: Cheat): void {
    this.queue.push(cheat);
  }

  wrap(source: (world: World) => InputFrame): (world: World) => InputFrame {
    return (world) => {
      // The events still on the world are the last step's: `step` clears them first.
      for (const e of world.events) this.seen[e.type] = (this.seen[e.type] ?? 0) + 1;
      for (const cheat of this.queue.splice(0)) {
        this.entries.push({ step: world.step, cheat });
        applyCheat(world, this.state, cheat);
      }
      holdCheats(world, this.state);
      return source(world);
    };
  }

  text(): string {
    return encodeCheats(this.entries);
  }
}

/** Plays a log's frames on `world` with the script's cheats at their steps (`run` with cheats). */
export function playWithCheats(world: World, log: InputLog, entries: readonly CheatEntry[]): void {
  const state = createCheatState();
  let next = 0;
  for (const frame of logFrames(log)) {
    for (let e = entries[next]; e !== undefined && e.step === world.step; e = entries[++next])
      applyCheat(world, state, e.cheat);
    holdCheats(world, state);
    step(world, frame);
  }
}
