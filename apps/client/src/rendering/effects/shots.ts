// The colossus's growth on screen, pure (card M4.C6, docs/systems/effects.md#growth): what the held upgrades wear on
// the walking body and which structure stands on which socket, where a turret's bolt is drawn between its socket and
// its body, and how long the flashes, the Resonance Pulse's ring, the heal and Trail of Light's lines glow. No three.
import type { Shape, World } from '@ww/game-core';

/** An attachment worn: its asset on one socket, and the structure standing there (its index; −1: none). */
export interface WornOn {
  readonly asset: string;
  readonly socket: string;
  readonly structure: number;
}

/**
 * The attachments of the upgrades held (`world.upgrades`, in order), each on every socket its `shows` names. The
 * structures stand as game-core builds them (`createStructures`): the next index for each `structure` effect, none
 * past the colossus's sockets; the jth structure of an upgrade on the jth socket it shows (else its first).
 */
export function wornOf(world: Pick<World, 'upgrades' | 'content' | 'colossusDef'>): WornOn[] {
  const out: WornOn[] = [];
  const room = world.colossusDef.structureSockets;
  let built = 0;
  for (const id of world.upgrades) {
    const u = Object.hasOwn(world.content.upgrades, id) ? world.content.upgrades[id] : undefined;
    if (!u) continue;
    const at = new Map<string, number>();
    let j = 0;
    for (const e of u.effects) {
      if (e.kind !== 'structure' || built >= room) continue;
      const socket = u.shows?.sockets[j] ?? u.shows?.sockets[0];
      if (socket !== undefined && !at.has(socket)) at.set(socket, built);
      built++;
      j++;
    }
    for (const socket of u.shows?.sockets ?? [])
      out.push({ asset: u.shows?.asset ?? '', socket, structure: at.get(socket) ?? -1 });
  }
  return out;
}

/** The height a bolt strikes a body at, in m. */
export const BOLT_HIT_Y = 0.8;

/** What a bolt is drawn from: the socket it left, the colossus's centre, the shot as the simulation has it. */
export interface BoltIn {
  /** The socket (the crystal) in the world, now. */
  sx: number;
  sy: number;
  sz: number;
  /** The colossus's centre the simulation flies its shots from. */
  cx: number;
  cz: number;
  /** The shot after the last step, its body (where it stands, its radius), its pace (m a step). */
  x: number;
  z: number;
  tx: number;
  tz: number;
  tr: number;
  by: number;
  /** Steps since it was fired, and since the last step (the drawn time's share past it). */
  flown: number;
  ahead: number;
}

export interface BoltOut {
  x: number;
  y: number;
  z: number;
  /** Its heading, a unit vector toward its body. */
  dx: number;
  dy: number;
  dz: number;
  /** How far it is from its socket to its body: 0 → 1. */
  k: number;
}

/**
 * A turret's bolt as drawn: the simulation flies it from the colossus's centre; on screen it leaves the socket and
 * reaches the body at `BOLT_HIT_Y`, the socket's offset shrinking as it goes, eased on by the drawn time's share.
 */
export function boltAt(b: BoltIn, out: BoltOut): BoltOut {
  const ddx = b.tx - b.x;
  const ddz = b.tz - b.z;
  const d = Math.hypot(ddx, ddz);
  const gap = Math.max(0, d - b.tr);
  const adv = Math.min(Math.max(0, b.by * b.ahead), gap);
  const px = d > 1e-9 ? b.x + (ddx / d) * adv : b.x;
  const pz = d > 1e-9 ? b.z + (ddz / d) * adv : b.z;
  const left = gap - adv;
  const travelled = Math.max(0, b.by * b.flown);
  const k = travelled + left > 1e-9 ? travelled / (travelled + left) : 1;
  out.k = k;
  out.x = px + (b.sx - b.cx) * (1 - k);
  out.z = pz + (b.sz - b.cz) * (1 - k);
  out.y = b.sy * (1 - k) + BOLT_HIT_Y * k;
  const hx = b.tx - out.x;
  const hy = BOLT_HIT_Y - out.y;
  const hz = b.tz - out.z;
  const l = Math.hypot(hx, hy, hz);
  if (l > 1e-9) {
    out.dx = hx / l;
    out.dy = hy / l;
    out.dz = hz / l;
  } else {
    out.dx = 0;
    out.dy = 0;
    out.dz = 1;
  }
  return out;
}

/** Steps: a turret's flash on its socket, the pulse's ring spreading, the heal's glow rising. */
export const FLASH_STEPS = 14;
export const PULSE_STEPS = 40;
export const HEAL_STEPS = 45;

/** A share of `steps` after `at` (steps) at `now`, faded: 1 at once, 0 when over or not yet; 0 for −1 (never). */
export function fade(now: number, at: number, steps: number): number {
  if (at < 0) return 0;
  const s = (now - at) / steps;
  return s >= 0 && s < 1 ? 1 - s : 0;
}

/** The pulse's ring `now`: its radius spreading from `from` to the wave's, eased out, and its glow; null when over. */
export function pulseRing(
  now: number,
  at: number,
  from: number,
  radius: number,
  out: { r: number; k: number },
): { r: number; k: number } | null {
  const s = (now - at) / PULSE_STEPS;
  if (!(s >= 0) || s >= 1) return null;
  out.r = from + (radius - from) * (1 - (1 - s) ** 3);
  out.k = (1 - s) ** 1.5;
  return out;
}

/** Whether a standing Wayfarer at (x, z) of `radius` stands in the wave (`healInPulse`'s test, for its heal shown). */
export function inWave(shape: Shape | undefined, x: number, z: number, radius: number): boolean {
  if (shape?.kind !== 'circle') return false;
  return Math.hypot(x - shape.x, z - shape.z) <= shape.radius + radius;
}

/** Steps a trail line fades out over before its last burn, and a burn's flare lasts. */
export const TRAIL_FADE = 18;
export const BURN_FLARE = 10;

/**
 * A Trail of Light line's glow `now` (0 → 1): steady while it lasts, flaring at each burn (every `every` steps,
 * the next at `next`), fading out over its last `TRAIL_FADE` steps; 0 once past `until`.
 */
export function trailGlow(line: { until: number; next: number }, every: number, now: number): number {
  const left = line.until + 1 - now;
  if (!(left > 0)) return 0;
  const out = Math.min(1, left / TRAIL_FADE);
  const since = every > 0 ? now - (line.next - every) : Number.POSITIVE_INFINITY;
  const flare = since >= 0 ? Math.max(0, 1 - since / BURN_FLARE) : 0;
  return out * (0.6 + 0.4 * flare);
}
