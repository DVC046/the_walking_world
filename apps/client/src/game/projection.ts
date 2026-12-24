// The projection (docs/systems/client.md#the-hud): the world in brief, for the HUD and the dev handle, never the world
// itself. `project` writes it from the world and a little memory the session keeps from its events (`noteEvents`: when
// each zone was last hit, the encounter's last line); the HUD takes a fresh one ten times a second and at once after an
// event it shows (`HUD_EVENTS`, counted by `HudMemory.noted`). No three and no React here: the session reads it.
import {
  RECALL_HOLD,
  recallCooldown,
  recallOffered,
  type SimEvent,
  type WakeBand,
  type World,
} from '@ww/game-core';
import type { Zone } from '@ww/shared/schemas';

/** The events the HUD answers at once rather than at its next tenth of a second. */
export const HUD_EVENTS: ReadonlySet<SimEvent['type']> = new Set([
  'wayfarer_hurt',
  'wayfarer_fell',
  'wayfarer_lifted',
  'zone_hit',
  'zone_broken',
  'staggered',
  'support_fired',
  'phase',
  'map_ended',
  'wake_entered',
  'wake_left',
  'recalled',
]);

/** What the session remembers of its events for the HUD (state alone does not say when a zone was hit). */
export interface HudMemory {
  /** Per zone, in the data's order: the step it was last hit (−1: never). */
  zoneHitAt: number[];
  /** The encounter's last line (a text key) and the step its phase began; null before any. */
  line: string | null;
  lineAt: number;
  /** HUD events seen so far: the HUD writes at once when it changes. */
  noted: number;
}

export function createHudMemory(world: World): HudMemory {
  return { zoneHitAt: world.colossus.zones.map(() => -1), line: null, lineAt: -1, noted: 0 };
}

/** Takes one step's events into the memory (the session calls it after every step). */
export function noteEvents(memory: HudMemory, world: World, events: readonly SimEvent[]): void {
  for (const e of events) {
    if (!HUD_EVENTS.has(e.type)) continue;
    memory.noted++;
    if ((e.type === 'zone_hit' || e.type === 'zone_broken') && e.subject !== undefined && e.subject >= 0)
      memory.zoneHitAt[e.subject] = e.step;
    if (e.type === 'phase' && e.subject !== undefined) {
      const message = world.encounter.def?.phases[e.subject]?.message;
      if (message) {
        memory.line = message;
        memory.lineAt = e.step;
      }
    }
  }
}

export interface ZoneLook {
  zone: Zone;
  integrity: number;
  max: number;
  broken: boolean;
  /** The step it was last hit (−1: never). */
  hitAt: number;
}

/** The world in brief (the dev handle's `play()`, the HUD's reading). */
export interface Projection {
  map: {
    id: string;
    width: number;
    height: number;
    start: { x: number; z: number };
    /** The colossus's way, south to north. */
    route: { x: number; z: number }[];
    length: number;
  };
  step: number;
  wayfarer: { x: number; z: number; facing: number; health: number; maxHealth: number };
  colossus: {
    x: number;
    z: number;
    heading: number;
    distance: number;
    arrived: boolean;
    vitality: number;
    maxVitality: number;
    energy: number;
    maxEnergy: number;
    /** A stagger is under way. */
    staggered: boolean;
  };
  /** The colossus's zones, in the data's order. */
  zones: ZoneLook[];
  /** How far along its way the colossus has walked, 0 to 1. */
  progress: number;
  /** The Wayfarer's distance band from the colossus (the simulation's, docs/systems/exploration.md#the-bands). */
  band: WakeBand;
  /** The recall: offered (outside the Wake), the hold 0 to 1, the steps of rest left, the recalls this map. */
  recall: { offered: boolean; hold: number; cooldown: number; count: number };
  /** The encounter's last line (a text key) and the step it began; null before any. */
  line: { key: string; at: number } | null;
  /** The Hollow alive, and the attacks still warning (struck ones are not counted). */
  hollow: number;
  warnings: number;
  ended: boolean;
  paused: boolean;
  /** Steps recorded in the log (equal to `step`). */
  logged: number;
  /** Rendered frames whose time ran past the catch-up and was dropped. */
  dropped: number;
}

/** What the session adds that the world does not hold. */
export interface ProjectionExtras {
  paused: boolean;
  logged: number;
  dropped: number;
}

export function project(world: World, memory: HudMemory, extras: ProjectionExtras): Projection {
  const { map, wayfarer: w, colossus: c } = world;
  const length = 'length' in map && typeof map.length === 'number' ? map.length : 0;
  const path = world.colossusPath.length;
  return {
    map: {
      id: map.id,
      width: map.width,
      height: map.height,
      start: { ...map.start },
      route: map.route.map((p) => ({ x: p.x, z: p.z })),
      length,
    },
    step: world.step,
    wayfarer: { x: w.x, z: w.z, facing: w.facing, health: w.health, maxHealth: w.maxHealth },
    colossus: {
      x: c.x,
      z: c.z,
      heading: c.heading,
      distance: c.distance,
      arrived: c.arrived,
      vitality: c.vitality,
      maxVitality: c.maxVitality,
      energy: c.energy,
      maxEnergy: c.maxEnergy,
      staggered: c.staggerUntil >= world.step,
    },
    zones: c.zones.map((z, i) => ({
      zone: z.zone,
      integrity: z.integrity,
      max: z.maxIntegrity,
      broken: z.broken,
      hitAt: memory.zoneHitAt[i] ?? -1,
    })),
    progress: c.arrived ? 1 : path > 0 ? Math.min(1, Math.max(0, c.distance / path)) : 0,
    band: world.wake.band,
    recall: {
      offered: recallOffered(world),
      hold: Math.min(1, world.recall.progress / RECALL_HOLD),
      cooldown: recallCooldown(world),
      count: world.recall.count,
    },
    line: memory.line ? { key: memory.line, at: memory.lineAt } : null,
    hollow: world.hollow.table.alive,
    warnings: world.attacks.reduce((n, a) => (a.struck ? n : n + 1), 0),
    ended: world.ended,
    paused: extras.paused,
    logged: extras.logged,
    dropped: extras.dropped,
  };
}
