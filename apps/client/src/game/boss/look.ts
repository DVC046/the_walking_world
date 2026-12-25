// The boss on screen, pure (card M3.C2, docs/systems/boss-screen.md): which body the bar follows and what it shows,
// which clip the boss plays (its roar between phases, its stagger, its burrow), how its weak points glow, what the
// camera holds beside the Wayfarer through the fight, and where the Black Gate stands. Reads the world; no three, no
// React, no content id: a boss is a rank, its clips the asset's contract (docs/game/compendium/hollow.md).
import {
  type AttackState,
  defOf,
  LEAP_STEPS,
  type SimEvent,
  WEAK_STUN,
  type World,
  weakPointsOf,
} from '@ww/game-core';
import type { Attack, Enemy } from '@ww/shared/schemas';
import { createPose, FLIGHT_STEPS, hollowPose, type KindClips, kindClips } from '../hollow/pose';

// ── The bar ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The body the bar follows: the encounter's marked one (an elite or a boss), else the first boss on the field; −1. */
export function shownBoss(world: World): number {
  const t = world.hollow.table;
  const marked = world.encounter.marked;
  if (marked >= 0 && t.used[marked] === 1) return marked;
  for (let i = 0; i < t.count; i++) if (t.used[i] === 1 && defOf(t, i).rank === 'boss') return i;
  return -1;
}

/** The step the boss in a slot stops roaring, from a `boss_roared` event (its phase's `roar`); −1 for another event. */
export function roarEnd(world: World, e: SimEvent): number {
  if (e.type !== 'boss_roared' || e.subject === undefined || e.subject < 0) return -1;
  const t = world.hollow.table;
  if (t.used[e.subject] !== 1) return -1;
  const roar = defOf(t, e.subject).phases?.[e.amount ?? -1]?.roar ?? 0;
  return e.step + roar;
}

export interface BossLook {
  /** The enemy's id and its name (a text key). */
  enemy: string;
  name: string;
  rank: Enemy['rank'];
  health: number;
  maxHealth: number;
  /** Its phases' thresholds, shares of its health (a boss's; none for an elite). */
  marks: number[];
  /** The phase it plays: −1 its own attacks, else an index into its phases. */
  phase: number;
  /** It roars now (between phases). */
  roaring: boolean;
  /** Its weak points while open: each one's share left (0: broken); empty while shut. */
  weak: number[];
}

/** What the bar shows of body `i` (`shownBoss`) at the world's step; `roarUntil` the session's memory of its roar. */
export function bossLook(world: World, i: number, roarUntil: number): BossLook | null {
  const t = world.hollow.table;
  if (i < 0 || t.used[i] !== 1) return null;
  const def = defOf(t, i);
  const phases = def.phases ?? [];
  const open = phases[world.hollow.boss.phase[i] ?? -1]?.weakPoints;
  return {
    enemy: def.id,
    name: def.name,
    rank: def.rank,
    health: Math.max(0, t.health[i] ?? 0),
    maxHealth: def.health,
    marks: phases.map((p) => p.below),
    phase: world.hollow.boss.phase[i] ?? -1,
    roaring: world.step < roarUntil,
    weak: weakPointsOf(world, i).map((h) => (open ? h / open.health : 0)),
  };
}

// ── Its clips ────────────────────────────────────────────────────────────────────────────────────────────────

/** Steps the boss sinks into the ash at the start of a burrow's warning; steps it rises as it erupts. */
export const SINK_STEPS = 40;
export const RISE_STEPS = 24;
/** Of the roar clip, the share an eruption plays (the head thrown up, the jaw wide). */
const ERUPT_SHARE = 0.4;
/** Steps between two flinches: a boss under the blade does not flinch at every blow. */
export const FLINCH_GAP = 90;
/** Steps the fallen boss crumbles (its `die`), then sinks. */
export const FALL_STEPS = 90;
export const FALL_SINK_STEPS = 90;

export interface BossClips extends KindClips {
  readonly roar: number;
  readonly stagger: number;
  /** The kinds that carry it over the ground and have no clip of their own: it burrows under, then erupts. */
  readonly burrows: ReadonlySet<Attack['kind']>;
}

/** The clips of a boss: a Hollow's (its phases' attacks among them), its roar and stagger, the kinds it burrows by. */
export function bossClips(def: Enemy, names: readonly string[]): BossClips {
  const attacks = [...def.attacks, ...(def.phases ?? []).flatMap((p) => p.attacks)];
  const base = kindClips({ ...def, attacks }, names);
  const burrows = new Set<Attack['kind']>();
  for (const a of attacks) if (FLIGHT_STEPS[a.kind] && !names.includes(`${a.kind}_wind`)) burrows.add(a.kind);
  return { ...base, roar: names.indexOf('roar'), stagger: names.indexOf('stagger'), burrows };
}

/** What the boss is doing now, as the screen remembers it beside the world. */
export interface BossMoment {
  attack: Pick<AttackState, 'kind' | 'warned' | 'strikeAt'> | undefined;
  now: number;
  /** The step it last flinched (−∞: never); how far its move clip has run. */
  hurtAt: number;
  cycle: number;
  /** Its roar: from `roarAt` to `roarUntil` (−1: none). */
  roarAt: number;
  roarUntil: number;
  /** A stun (a weak point broken, Groundbreaker): from `stunAt` (−1: none) to `stunUntil`. */
  stunAt: number;
  stunUntil: number;
}

export interface BossPose {
  /** The clip (−1: its rest pose) and how far through it, 0 to 1. */
  clip: number;
  phase: number;
  /** How far under the ash it is, 0 (standing) to 1 (gone under). */
  sink: number;
}

export function createBossPose(): BossPose {
  return { clip: -1, phase: 0, sink: 0 };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const hollow = createPose();

/** The boss's pose at `m.now`: a burrow, a roar, a stagger, else a Hollow's (`hollowPose`). Writes into `out`. */
export function bossPose(clips: BossClips, m: BossMoment, out: BossPose): BossPose {
  const { attack, now } = m;
  out.sink = 0;
  if (attack?.kind && clips.burrows.has(attack.kind)) {
    const span = Math.max(1, attack.strikeAt - attack.warned);
    const lift = attack.strikeAt - Math.min(LEAP_STEPS, span - 1);
    if (now < attack.strikeAt) {
      // It digs in where it stands, gone under before it moves (the flight is the simulation's, under the ash).
      out.clip = clips.move;
      out.phase = m.cycle - Math.floor(m.cycle);
      out.sink = smooth(
        clamp01((now - attack.warned) / Math.max(1, Math.min(SINK_STEPS, lift - attack.warned))),
      );
      return out;
    }
    if (now < attack.strikeAt + RISE_STEPS) {
      const k = (now - attack.strikeAt) / RISE_STEPS;
      out.clip = clips.roar >= 0 ? clips.roar : clips.move;
      out.phase = ERUPT_SHARE * k;
      out.sink = 1 - smooth(clamp01(k));
      return out;
    }
  }
  if (m.roarUntil > m.roarAt && now >= m.roarAt && now < m.roarUntil && clips.roar >= 0) {
    out.clip = clips.roar;
    out.phase = (now - m.roarAt) / (m.roarUntil - m.roarAt);
    return out;
  }
  if (m.stunAt >= 0 && now >= m.stunAt && now <= m.stunUntil + 1 && clips.stagger >= 0) {
    out.clip = clips.stagger;
    out.phase = clamp01((now - m.stunAt) / Math.max(1, m.stunUntil + 1 - m.stunAt));
    return out;
  }
  hollowPose(clips, attack, now, m.hurtAt, m.cycle, hollow);
  out.clip = hollow.clip;
  out.phase = hollow.phase;
  return out;
}

/** How the fallen boss shows `age` steps after it fell: the `die` clip's phase, then how far it has sunk; false: gone. */
export function fallenBoss(age: number, out: { phase: number; sunk: number }): boolean {
  if (!(age >= 0 && age < FALL_STEPS + FALL_SINK_STEPS)) return false;
  out.phase = clamp01(age / FALL_STEPS);
  out.sunk = age < FALL_STEPS ? 0 : (age - FALL_STEPS) / FALL_SINK_STEPS;
  return true;
}

// ── Its weak points ──────────────────────────────────────────────────────────────────────────────────────────

/** A weak point's light (the glow slot's level): dull while shut, pulsing bright while open, a flash then dark once broken. */
export const WEAK_SHUT = 0.35;
export const WEAK_OPEN = 1.9;
export const WEAK_PULSE = 0.5;
export const WEAK_FLASH = 3.5;
export const WEAK_FLASH_STEPS = 12;

/** The light of a weak point at `now`: `left` its share left while open (undefined: shut), `brokenAt` its last break. */
export function weakGlow(now: number, left: number | undefined, brokenAt: number): number {
  const since = now - brokenAt;
  if (brokenAt >= 0 && since >= 0 && since < WEAK_STUN)
    return since < WEAK_FLASH_STEPS ? WEAK_FLASH * (1 - since / WEAK_FLASH_STEPS) : 0;
  if (left !== undefined && left > 0) return WEAK_OPEN + WEAK_PULSE * Math.sin(now * 0.3);
  return WEAK_SHUT;
}

// ── The camera ───────────────────────────────────────────────────────────────────────────────────────────────

/** How far from the Wayfarer a point the fight holds in view may be (m): farther, the Wayfarer would leave the frame. */
export const SHOW_REACH = 14;

/**
 * While a boss is on the field (a rank, never an id): writes into `out` its place and the colossus's, those within
 * `SHOW_REACH` of the Wayfarer, for the camera's `boss` frame to hold beside it; returns whether one is (else `out` is
 * left empty).
 */
export function bossFocus(
  world: World,
  wayfarer: { x: number; z: number },
  colossus: { x: number; z: number },
  out: { x: number; z: number }[],
): boolean {
  out.length = 0;
  const i = shownBoss(world);
  const t = world.hollow.table;
  if (i < 0 || defOf(t, i).rank !== 'boss') return false;
  const [body, giant] = held;
  body.x = t.x[i] ?? 0;
  body.z = t.z[i] ?? 0;
  giant.x = colossus.x;
  giant.z = colossus.z;
  bossShow(wayfarer, held, out);
  return true;
}

const held: [{ x: number; z: number }, { x: number; z: number }] = [
  { x: 0, z: 0 },
  { x: 0, z: 0 },
];

/** Writes into `out` the points of `points` the camera holds beside the Wayfarer (those within `SHOW_REACH`). */
export function bossShow(
  wayfarer: { x: number; z: number },
  points: readonly { x: number; z: number }[],
  out: { x: number; z: number }[],
): { x: number; z: number }[] {
  out.length = 0;
  for (const p of points) if (Math.hypot(p.x - wayfarer.x, p.z - wayfarer.z) <= SHOW_REACH) out.push(p);
  return out;
}

// ── The gate ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Where the gate stands: across the route at its `X` row (x on the route, z the mark's), facing the south. */
export function gatePlace(
  gate: { x: number; z: number },
  route: readonly { x: number; z: number }[],
): { x: number; z: number; facing: number } {
  let x = gate.x;
  for (let k = 1; k < route.length; k++) {
    const a = route[k - 1] as { x: number; z: number };
    const b = route[k] as { x: number; z: number };
    const lo = Math.min(a.z, b.z);
    const hi = Math.max(a.z, b.z);
    if (gate.z < lo || gate.z > hi) continue;
    x = hi === lo ? (a.x + b.x) / 2 : a.x + ((b.x - a.x) * (gate.z - a.z)) / (b.z - a.z);
    break;
  }
  // Its front is +Z: turned half round, it faces the colossus coming up from the south.
  return { x, z: gate.z, facing: Math.PI };
}

/** The shut slabs fade as the Wayfarer comes near (the doorway is open ground: they can pass): 1 far, `SLAB_NEAR` close. */
export const SLAB_NEAR = 0.35;
export const SLAB_FADE = [4, 10] as const;

export function slabOpacity(distance: number): number {
  const [near, far] = SLAB_FADE;
  return SLAB_NEAR + (1 - SLAB_NEAR) * clamp01((distance - near) / (far - near));
}
