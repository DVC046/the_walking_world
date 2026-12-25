// The encounter runner and the director (docs/game/10-journey.md#encounters, #the-director; docs/systems/hollow.md#the-
// director). The script is the data's: phases start by the share of the route the colossus has walked (`phase`), and a
// phase's groups enter at once, then every `every` steps of the encounter's clock until the next phase, never above the
// cap alive. The clock is the colossus's walk: a step at walking speed counts one, a step while it waits for a far
// Wayfarer counts its share, a stagger or the route's end none (a siege's work at its obstacle one); so a waiting colossus meets no more Hollow on its way
// than a walking one (docs/systems/exploration.md#a-waiting-colossus). The director only
// decides where: a spawn spot on the group's edge (relative to the colossus's way), at least `MIN_SPAWN_DISTANCE` from
// the Wayfarer, off screen where it can, drawn from the stream `spawn:<phase>:<n>`; a map without such a spot gets a
// place on a ring round the colossus on that edge. Every body is placed on open ground, clear of walls, the feet and
// its kin, and as far from the Wayfarer.
//
// What the kinds mean beyond sending groups (docs/systems/journey.md#encounters): an `objective` phase holds the next
// one while its objective is open (`openObjective`, `meetObjective`: the hook the siege fills); a `boss` phase holds it
// until its boss has entered and fallen; an `elite` or `boss` phase marks the elite or boss its groups send
// (`elite_entered`, `marked`), and such a body that cannot enter tries again `RETRY` steps later.
import { datan2, dcos, dsin, type Vec2 } from '@ww/shared';
import { type Encounter, MIN_SPAWN_DISTANCE } from '@ww/shared/schemas';
import { heldAtArena } from '../colossus/arena';
import { besieging } from '../colossus/obstacle';
import type { Hasher } from '../hash';
import { addHollow } from '../hollow/table';
import { overlapsBlocked } from '../move/collide';
import { emit, type Stream, stream, type World } from '../world';

/** The side of the colossus's way a group enters from (`Edge` in the schemas). */
export type Edge = Encounter['phases'][number]['groups'][number]['edge'];

/** Beyond this distance from the Wayfarer a spot is taken to be off screen (the upright phone's Wake frame), in m. */
export const OFF_SCREEN = 20;
/** Spawn spots farther than this from the colossus are left out (a group should arrive), in m. */
export const SPAWN_REACH = 48;
/** The ring a spot is made on when the map has none on the edge: its radius round the colossus, in m. */
export const RING = 24;
/** Places tried on that ring. */
const RING_TRIES = 24;
/** Places tried round a spot for a group's bodies, per body. */
const PLACE_TRIES = 6;
/** Steps of the clock before a marked group (an elite's, a boss's) that could not enter tries again. */
export const RETRY = 60;

/** Where the objective stands: none held, open (an objective phase holds the next), met. */
export const OBJECTIVE_NONE = 0;
export const OBJECTIVE_OPEN = 1;
export const OBJECTIVE_MET = 2;

type Phase = Encounter['phases'][number];

export interface EncounterState {
  readonly def: Encounter | null;
  /** The phase under way, an index into the def's; −1 before the first. */
  phase: number;
  /** The encounter's clock, in steps of walking (above). */
  clock: number;
  /** Per group of the phase: the clock it enters next at; −1 for no more. */
  readonly next: Float64Array;
  /** Groups sent so far (each names its stream). */
  groups: number;
  /** The objective (`OBJECTIVE_*`): an objective phase holds the next while it is open. */
  objective: number;
  /** The slot of the elite or boss the phase marked, until it falls; −1 for none. */
  marked: number;
}

export function createEncounterState(def: Encounter | null): EncounterState {
  const most = def ? Math.max(1, ...def.phases.map((p) => p.groups.length)) : 0;
  return {
    def,
    phase: -1,
    clock: 0,
    next: new Float64Array(most).fill(-1),
    groups: 0,
    objective: OBJECTIVE_NONE,
    marked: -1,
  };
}

export function hashEncounter(h: Hasher, state: EncounterState): void {
  h.str(state.def?.id ?? '')
    .int(state.phase)
    .int(state.groups)
    .f64(state.clock)
    .int(state.objective)
    .int(state.marked);
  h.u32(state.next.length);
  for (const n of state.next) h.f64(n);
}

/** The angle of (x, z) from the colossus, from its heading toward its right, in degrees −180 … 180. */
function bearing(world: World, x: number, z: number): number {
  const c = world.colossus;
  const a = ((datan2(x - c.x, z - c.z) - c.heading) * 180) / Math.PI;
  return ((((a + 180) % 360) + 360) % 360) - 180;
}

/** Whether a place at `bearing` degrees lies on the edge. */
export function onEdge(edge: Edge, deg: number): boolean {
  const abs = Math.abs(deg);
  switch (edge) {
    case 'ahead':
      return abs <= 60;
    case 'behind':
      return abs >= 120;
    case 'right':
      return deg >= 30 && deg <= 150;
    case 'left':
      return deg <= -30 && deg >= -150;
    case 'sides':
      return abs >= 30 && abs <= 150;
    case 'any':
      return true;
  }
}

/** Whether a body of radius `r` may enter at (x, z): on the map, on open ground, clear of the feet and its kin, far enough. */
export function canEnter(world: World, x: number, z: number, r: number): boolean {
  const map = world.map;
  if (x - r < 0 || z - r < 0 || x + r > map.width || z + r > map.height) return false;
  const w = world.wayfarer;
  const wx = x - w.x;
  const wz = z - w.z;
  if (wx * wx + wz * wz < MIN_SPAWN_DISTANCE * MIN_SPAWN_DISTANCE) return false;
  if (overlapsBlocked(map, x, z, r)) return false;
  const c = world.colossus;
  for (let k = 0; k < c.feet.length; k++) {
    const f = c.feet[k];
    const fr = (world.colossusDef.feet[k]?.radius ?? 0) + r;
    if (f && (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z) < fr * fr) return false;
  }
  const t = world.hollow.table;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const dx = (t.x[i] ?? 0) - x;
    const dz = (t.z[i] ?? 0) - z;
    const reach = (t.radius[i] ?? 0) + r;
    if (dx * dx + dz * dz < reach * reach) return false;
  }
  return true;
}

const candidates: Vec2[] = [];
const far: Vec2[] = [];

/** Where a group on `edge` enters, or null when no place will do. */
export function chooseSpot(world: World, edge: Edge, r: number, rng: Stream): Vec2 | null {
  const c = world.colossus;
  candidates.length = 0;
  for (const spot of world.map.spawns ?? []) {
    const { x, z } = spot.at;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz > SPAWN_REACH * SPAWN_REACH) continue;
    if (!onEdge(edge, bearing(world, x, z)) || !canEnter(world, x, z, r)) continue;
    candidates.push(spot.at);
  }
  if (candidates.length === 0) {
    // No spot on that edge: a place on a ring round the colossus, the tries spread evenly from a random start.
    const start = rng.range(0, 360);
    for (let k = 0; k < RING_TRIES; k++) {
      const deg = start + (360 * k) / RING_TRIES;
      const rel = ((((deg + 180) % 360) + 360) % 360) - 180;
      if (!onEdge(edge, rel)) continue;
      const a = c.heading + (rel * Math.PI) / 180;
      const x = c.x + dsin(a) * RING;
      const z = c.z + dcos(a) * RING;
      if (canEnter(world, x, z, r)) candidates.push({ x, z });
    }
  }
  if (candidates.length === 0) return null;
  const w = world.wayfarer;
  far.length = 0;
  for (const p of candidates) {
    const dx = p.x - w.x;
    const dz = p.z - w.z;
    if (dx * dx + dz * dz >= OFF_SCREEN * OFF_SCREEN) far.push(p);
  }
  const pool = far.length > 0 ? far : candidates;
  return pool[rng.int(0, pool.length - 1)] ?? null;
}

/** Sends one group: up to `count` bodies of kind `kind` round a spot on `edge`, as the cap allows. Returns how many. */
export function sendGroup(world: World, kind: number, count: number, edge: Edge, rng: Stream): number {
  const t = world.hollow.table;
  const cap = Math.min(world.encounter.def?.cap ?? 0, t.capacity);
  // Sites' guards live beside the cap, in slots of their own: only the encounter's bodies count against it.
  let guards = 0;
  for (const s of world.sites.list) if (s.guardSlot >= 0) guards++;
  const n = Math.min(count, cap - (t.alive - guards));
  const def = t.defs[kind];
  if (n <= 0 || def === undefined) return 0;
  const spot = chooseSpot(world, edge, def.radius, rng);
  if (!spot) return 0;
  const c = world.colossus;
  const facing = datan2(c.x - spot.x, c.z - spot.z);
  const step = def.radius * 2 + 0.2;
  let sent = 0;
  // A sunflower round the spot: the k-th place at √k steps out, the golden angle apart.
  for (let k = 0; sent < n && k < n * PLACE_TRIES; k++) {
    const rad = step * Math.sqrt(k);
    const a = k * 2.399963229728653;
    const x = spot.x + dsin(a) * rad;
    const z = spot.z + dcos(a) * rad;
    if (!canEnter(world, x, z, def.radius)) continue;
    const i = addHollow(t, kind, x, z, facing);
    if (i < 0) break;
    emit(world, 'hollow_spawned', x, z, { subject: i, ref: def.id });
    sent++;
  }
  return sent;
}

/** Opens the objective: an objective phase holds the next until `meetObjective` (the siege, as the colossus stops). */
export function openObjective(world: World): void {
  world.encounter.objective = OBJECTIVE_OPEN;
}

/** Meets the open objective, releasing its phase: `objective` at the colossus, `ref` 'objective'. */
export function meetObjective(world: World): void {
  const state = world.encounter;
  if (state.objective !== OBJECTIVE_OPEN) return;
  state.objective = OBJECTIVE_MET;
  emit(world, 'objective', world.colossus.x, world.colossus.z, { ref: 'objective' });
}

/** The kind of the enemy a group names, an index into the table's defs (−1 for none). */
function kindOf(world: World, enemy: string): number {
  return world.hollow.table.defs.findIndex((d) => d.id === enemy);
}

/** The rank the phase marks: an elite phase its elite, a boss phase its boss; none for the others. */
function markedRank(phase: Phase): 'elite' | 'boss' | null {
  return phase.kind === 'elite' ? 'elite' : phase.kind === 'boss' ? 'boss' : null;
}

/** Whether the phase under way holds the next one: an open objective, a boss not yet in or not yet fallen. */
export function holds(world: World): boolean {
  const state = world.encounter;
  const phase = state.def?.phases[state.phase];
  if (!phase) return false;
  if (phase.kind === 'objective') return state.objective === OBJECTIVE_OPEN;
  if (phase.kind !== 'boss') return false;
  if (state.marked >= 0) return true;
  const defs = world.hollow.table.defs;
  return phase.groups.some(
    (g, k) => (state.next[k] ?? -1) >= 0 && defs[kindOf(world, g.enemy)]?.rank === 'boss',
  );
}

/** Whether the script's last boss has fallen (none in it: true): its phase passed, or under way and holding nothing. */
export function bossBeaten(world: World): boolean {
  const state = world.encounter;
  const phases = state.def?.phases ?? [];
  let last = -1;
  for (let p = 0; p < phases.length; p++) if (phases[p]?.kind === 'boss') last = p;
  return last < 0 || state.phase > last || (state.phase === last && !holds(world));
}

/** Forgets the marked body once it has fallen; a boss's fall releases its phase (`objective`, `ref` 'boss'). */
function watchMarked(world: World): void {
  const state = world.encounter;
  const slot = state.marked;
  if (slot < 0) return;
  let fell = world.hollow.table.used[slot] !== 1;
  for (const e of world.events) if (e.type === 'hollow_died' && e.subject === slot) fell = true;
  if (!fell) return;
  state.marked = -1;
  if (state.def?.phases[state.phase]?.kind === 'boss')
    emit(world, 'objective', world.colossus.x, world.colossus.z, { ref: 'boss' });
}

/** The slot of the last body placed this step (its `hollow_spawned`), or −1. */
function lastEntered(world: World): number {
  const events = world.events;
  for (let k = events.length - 1; k >= 0; k--) {
    const e = events[k];
    if (e?.type === 'hollow_spawned') return e.subject ?? -1;
  }
  return -1;
}

/** The director's part of a step: start the phases the colossus has walked into, send the groups that are due. */
export function runEncounter(world: World): void {
  const state = world.encounter;
  const def = state.def;
  if (!def) return;
  const walk = world.colossusDef.walkSpeed;
  // At work on a siege's obstacle, or held at a boss's arena, the colossus stands, but the waves keep their time.
  state.clock +=
    besieging(world) || heldAtArena(world) ? 1 : walk > 0 ? Math.min(world.colossus.speed / walk, 1) : 1;
  watchMarked(world);
  const length = world.colossusPath.length;
  const share = length > 0 ? world.colossus.distance / length : 1;
  for (
    let p = state.phase + 1;
    p < def.phases.length && (def.phases[p]?.at ?? 2) <= share && !holds(world);
    p++
  ) {
    state.phase = p;
    const phase = def.phases[p];
    if (!phase) break;
    // A new objective phase waits for its own objective.
    if (phase.kind === 'objective' && state.objective === OBJECTIVE_MET) state.objective = OBJECTIVE_NONE;
    state.next.fill(-1);
    for (let g = 0; g < phase.groups.length; g++) state.next[g] = state.clock;
    const c = world.colossus;
    emit(world, 'phase', c.x, c.z, { subject: p, ref: phase.kind });
  }
  const phase = def.phases[state.phase];
  if (!phase) return;
  const t = world.hollow.table;
  for (let g = 0; g < phase.groups.length; g++) {
    const due = state.next[g] ?? -1;
    if (due < 0 || due > state.clock) continue;
    const group = phase.groups[g];
    if (!group) continue;
    const rng = stream(world, `spawn:${state.phase}:${state.groups}`);
    state.groups++;
    const kind = kindOf(world, group.enemy);
    const sent = sendGroup(world, kind, group.count, group.edge, rng);
    state.next[g] = group.every ? state.clock + group.every : -1;
    if (t.defs[kind]?.rank !== markedRank(phase)) continue;
    if (sent === 0) {
      // An elite or a boss is not skipped: it tries again shortly (the cap full, no place on its edge).
      if (!group.every) state.next[g] = state.clock + RETRY;
      continue;
    }
    const slot = lastEntered(world);
    state.marked = slot;
    emit(world, 'elite_entered', t.x[slot] ?? 0, t.z[slot] ?? 0, { subject: slot, ref: group.enemy });
  }
}
