// The projection (docs/systems/client.md#the-hud): the world in brief, for the HUD and the dev handle, never the world
// itself. `project` writes it from the world and a little memory the session keeps from its events (`noteEvents`: when
// each zone was last hit, the encounter's last line); the HUD takes a fresh one ten times a second and at once after an
// event it shows (`HUD_EVENTS`, counted by `HudMemory.noted`). No three and no React here: the session reads it.
import {
  fragmentsTaken,
  RECALL_HOLD,
  recallCooldown,
  recallOffered,
  SIEGE_BROKEN,
  SIEGE_WORKING,
  type SimEvent,
  siegeProgress,
  type WakeBand,
  type World,
} from '@ww/game-core';
import { resonatorBar } from '@ww/shared/rules/offer';
import type { Zone } from '@ww/shared/schemas';
import { type BossLook, bossLook, roarEnd, shownBoss } from './boss/look';
import { interactPaint, makeInteractPaint, type RewardLine, rewardLines } from './sites/look';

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
  'site_found',
  'siege_began',
  'obstacle_struck',
  'elite_entered',
  'boss_roared',
  'weak_point_opened',
  'weak_point_broken',
  'resonator_full',
  'boon_chosen',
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
  /** The last site found (an index into `world.sites.list`) and the step it was found; −1 before any. */
  found: number;
  foundAt: number;
  /** The step the last boss's roar ends (card M3.C2); −1 before any. */
  roarUntil: number;
}

export function createHudMemory(world: World): HudMemory {
  return {
    zoneHitAt: world.colossus.zones.map(() => -1),
    line: null,
    lineAt: -1,
    noted: 0,
    found: -1,
    foundAt: -1,
    roarUntil: -1,
  };
}

/** Takes one step's events into the memory (the session calls it after every step). */
export function noteEvents(memory: HudMemory, world: World, events: readonly SimEvent[]): void {
  for (const e of events) {
    if (!HUD_EVENTS.has(e.type)) continue;
    memory.noted++;
    if ((e.type === 'zone_hit' || e.type === 'zone_broken') && e.subject !== undefined && e.subject >= 0)
      memory.zoneHitAt[e.subject] = e.step;
    if (e.type === 'boss_roared') memory.roarUntil = roarEnd(world, e);
    if (e.type === 'site_found') {
      memory.found = world.sites.list.findIndex((s) => s.site.index === e.subject);
      memory.foundAt = e.step;
    }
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
  /** The map's sites (card M2.C3): the discovery, where it stands, found, the channel held so far (steps). */
  sites: { discovery: string; x: number; z: number; found: boolean; progress: number }[];
  /** What the Interact button offers (a site in reach, a relic lying near, nothing) and the channel's share. */
  interact: { offered: 'site' | 'relic' | null; hold: number };
  /** The relic carried (a resource id), or null. */
  carrying: string | null;
  /** The last site found: its discovery, name and hint (text keys), the step, what it gave; null before any. */
  discovery: { id: string; name: string; hint: string; at: number; rewards: RewardLine[] } | null;
  /**
   * The siege's obstacle (docs/systems/journey.md#the-siege), null on a map without one: where the rocks lie, whether
   * the colossus works at them or has broken through, and the work done 0 to 1 (the HUD's bar, M3.C3).
   */
  siege: { x: number; z: number; working: boolean; broken: boolean; progress: number } | null;
  /** The marked elite or the boss the bar follows (card M3.C2, boss/look.ts); null without one. */
  boss: BossLook | null;
  /**
   * The Resonator (docs/systems/progression.md#the-resonator): the fragments into the bar filling and its size, and the
   * offers made this map, and the offer standing (its cards, the boon screen's), null when none: the HUD's bar glows full while one stands.
   */
  resonator: { into: number; size: number; made: number; offer: { boon: string; rank: number }[] | null };
  /** The Hollow alive, and the attacks still warning (struck ones are not counted). */
  hollow: number;
  warnings: number;
  ended: boolean;
  paused: boolean;
  /** Frames in the log: `step`, and one more per boon chosen (a choice takes a frame, not a step). */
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

/** The Resonator in brief: the bar filling and the offer standing. */
function resonatorLook(world: World): Projection['resonator'] {
  const bar = resonatorBar(fragmentsTaken(world.pickups));
  const offer = world.resonator.offer;
  return {
    into: bar.into,
    size: bar.size,
    made: world.resonator.made,
    offer: offer ? offer.map((c) => ({ boon: c.boon, rank: c.rank })) : null,
  };
}

export function project(world: World, memory: HudMemory, extras: ProjectionExtras): Projection {
  const { map, wayfarer: w, colossus: c } = world;
  const offer = interactPaint(world, makeInteractPaint());
  const found = world.sites.list[memory.found];
  const carried = world.pickups.resources[world.pickups.carrying];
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
    sites: world.sites.list.map((s) => ({
      discovery: s.def.id,
      x: s.site.at.x,
      z: s.site.at.z,
      found: s.found,
      progress: s.progress,
    })),
    interact: { offered: offer.offered, hold: offer.hold },
    carrying: carried?.id ?? null,
    discovery: found
      ? {
          id: found.def.id,
          name: found.def.name,
          hint: found.def.hint,
          at: memory.foundAt,
          rewards: rewardLines(found, world),
        }
      : null,
    siege:
      world.siege.stopAt < 0
        ? null
        : {
            x: world.siege.x,
            z: world.siege.z,
            working: world.siege.stage === SIEGE_WORKING,
            broken: world.siege.stage === SIEGE_BROKEN,
            progress: siegeProgress(world.siege),
          },
    boss: bossLook(world, shownBoss(world), memory.roarUntil),
    resonator: resonatorLook(world),
    hollow: world.hollow.table.alive,
    warnings: world.attacks.reduce((n, a) => (a.struck ? n : n + 1), 0),
    ended: world.ended,
    paused: extras.paused,
    logged: extras.logged,
    dropped: extras.dropped,
  };
}
