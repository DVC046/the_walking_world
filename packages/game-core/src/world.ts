// The world (docs/systems/simulation.md): plain state, built from a map, the content, a seed and a starting
// state. Content arrives as an argument, never by importing @ww/game-data; no content id is named in code
// (ADR 0013): the start names the Wayfarer and the colossus, the data names the rest.
import { Rng, type Vec2 } from '@ww/shared';
import type {
  Boon,
  Colossus,
  Discovery,
  Encounter,
  Enemy,
  Lesson,
  Memory,
  Resource,
  Skill,
  Structure,
  Support,
  Upgrade,
  Wayfarer,
  Weapon,
  Zone,
} from '@ww/shared/schemas';
import type { Shape } from './attack/shape';
import type { AttackState } from './attack/system';
import { createResonator, type ResonatorState } from './boons/state';
import { type ArenaState, createArena } from './colossus/arena';
import { placeFeet } from './colossus/gait';
import { createSiege, type SiegeState } from './colossus/obstacle';
import { type Path, pathFor, poseAt } from './colossus/path';
import { createStructures, type StructuresState } from './colossus/structures/state';
import { createSupports, type SupportState } from './colossus/supports/state';
import { bandAt, createWakeState, type WakeState } from './colossus/wake';
import { createEncounterState, type EncounterState } from './encounter/director';
import { createEventBuffer, type EventBuffer, type EventType, pushEvent, type SimEvent } from './events';
import { createHollowState, type HollowState } from './hollow/state';
import { createInputState, type InputState } from './input';
import { createLessons, type LessonsState } from './lessons/state';
import { createObjective, type ObjectiveState } from './objective/state';
import { createPickups, type PickupsState } from './pickups/state';
import { createProjectiles, type ProjectileTable } from './projectiles/table';
import { buildSites, createSitesState, type SimSite, type SitesState } from './sites/state';
import { foldStats, type Stats, useFolded } from './stats';
import { createRecallState, type RecallState } from './wayfarer/recall';
import { createSkillsState, type SkillsState } from './wayfarer/skills/state';
import { createWeaponState, type WeaponState } from './wayfarer/weapon';

/**
 * The rules' version. Raise it whenever a change alters a run (the same seed, content and frames giving a
 * different hash), re-pin the golden hashes and say why in the commit (docs/lanes/A-rules-and-simulation.md).
 */
export const RULES_VERSION = 17;

type ById<T> = Readonly<Record<string, T>>;

/** The content the simulation reads, by id: the generated registry's `*_BY_ID` maps fit it as they are. */
export interface Content {
  readonly wayfarers: ById<Wayfarer>;
  readonly weapons: ById<Weapon>;
  readonly skills: ById<Skill>;
  readonly colossi: ById<Colossus>;
  readonly supports: ById<Support>;
  readonly structures: ById<Structure>;
  readonly upgrades: ById<Upgrade>;
  readonly boons: ById<Boon>;
  readonly enemies: ById<Enemy>;
  readonly resources: ById<Resource>;
  readonly discoveries: ById<Discovery>;
  readonly memories: ById<Memory>;
  readonly encounters: ById<Encounter>;
  /** The first journey's lessons; none: nothing is taught (docs/systems/lessons.md). */
  readonly lessons?: ById<Lesson>;
}

/**
 * What the simulation needs of a map, in world units (a cell is 1 m; x east, z north). Worldgen's `WalkMap`
 * fits it as it is (walkmap.test.ts); tests may still write one by hand. Cards add the fields their systems read
 * (the spawn spots, the sites: all on the `WalkMap` already).
 */
export interface SimMap {
  readonly id: string;
  /** Cells along x and along z. */
  readonly width: number;
  readonly height: number;
  /** Where the Wayfarer starts. */
  readonly start: Vec2;
  /** The colossus's way, a polyline from the start of the map to its end (at least two points). */
  readonly route: readonly Vec2[];
  /** A worldgen `FLOOR` per cell, row by row from the south (`floor(z) * width + floor(x)`); cliff, ruin, tree, prop block. */
  readonly cells: Uint8Array;
  /** The places groups enter from (`e` cells; worldgen's `spawns`); none: the director makes a place on a ring. */
  readonly spawns?: readonly { readonly at: Vec2 }[];
  /** The map's script (an encounter's id); none: no Hollow come. */
  readonly encounter?: string;
  /** The places worth leaving the colossus for (worldgen's `sites`); none: no sites. */
  readonly sites?: readonly SimSite[];
  /** The route's slots south to north (worldgen's `slots`): a role and the z of its south edge; none: no siege. */
  readonly slots?: readonly { readonly role: string; readonly z: number }[];
}

/** The state a map starts from: who walks it and what the journey carried in (docs/game/10-journey.md). */
export interface WorldStart {
  readonly wayfarer: string;
  readonly colossus: string;
  readonly upgrades?: readonly string[];
  readonly boons?: readonly string[];
  /** The colossus's vitality carried from the last map; full when left out. */
  readonly vitality?: number;
  /** The discovery ids the profile found before (`archive.sites`): a once-per-profile site keeps its rare rewards. */
  readonly discovered?: readonly string[];
  /** The lesson ids the profile has seen: they are not taught again. */
  readonly lessonsSeen?: readonly string[];
}

export interface WorldOptions {
  readonly map: SimMap;
  readonly content: Content;
  readonly seed: string | number;
  readonly start: WorldStart;
}

/**
 * A named random stream: an `Rng` that counts its draws, so the hash can cover it (the seed, the name and the
 * count fix its state). Streams come from `stream(world, name)`; they do not fork further.
 */
export class Stream extends Rng {
  draws: number;
  constructor(seed: string) {
    super(seed);
    this.draws = 0;
  }
  override uint32(): number {
    this.draws = (this.draws ?? 0) + 1;
    return super.uint32();
  }
  override fork(): never {
    throw new Error('Stream.fork: take another named stream from the world');
  }
}

export interface WayfarerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** The way it faces, in radians from north (+z) towards east (+x). */
  facing: number;
  health: number;
  maxHealth: number;
  /** The last step of its mercy after a hit (−1 before the first): no damage until the step after. */
  mercyUntil: number;
  /** The step a blow last hurt it (−1: never): the Wake's regeneration waits for quiet. */
  hurtAt: number;
  /** A knockback under way: its velocity in m/s and the steps it still runs (docs/systems/combat.md#knockback). */
  kx: number;
  kz: number;
  knockSteps: number;
}

/** A zone of the colossus's body (docs/game/04-colossus.md#zones), in the data's order. */
export interface ZoneState {
  readonly zone: Zone;
  integrity: number;
  maxIntegrity: number;
  broken: boolean;
}

/** A foot of the colossus (docs/systems/colossus.md#the-gait), in world m. */
export interface FootState {
  /** Where it stands; in the air, where it left the ground. */
  x: number;
  z: number;
  /** Where it lands next; where it stands while it stands. */
  tx: number;
  tz: number;
  air: boolean;
}

export interface ColossusState {
  x: number;
  z: number;
  /** In radians from north (+z) towards east (+x). */
  heading: number;
  /** How far along its path it has walked, in m. */
  distance: number;
  /** Its speed now, in m/s (it eases between walking and waiting). */
  speed: number;
  /** It has reached the end of its path and stands there. */
  arrived: boolean;
  /** In the data's order. */
  readonly feet: FootState[];
  vitality: number;
  maxVitality: number;
  energy: number;
  maxEnergy: number;
  readonly zones: ZoneState[];
  /** Worn by breakers' blows; at 0 it staggers (docs/systems/colossus.md#combat). */
  stability: number;
  maxStability: number;
  /** The last step of a stagger under way (−1: none): it stands, no supports; then stability refills. */
  staggerUntil: number;
  /** The step a blow last hurt it (−1: never): recovery and mending wait for quiet. */
  hurtAt: number;
}

export interface World {
  readonly rulesVersion: number;
  readonly seed: string;
  readonly map: SimMap;
  readonly content: Content;
  readonly start: WorldStart;
  /** The content's Wayfarer and colossus with the effects held folded in (`stats.ts`): what the systems read. */
  wayfarerDef: Wayfarer;
  colossusDef: Colossus;
  /** What the effects held change that no def holds (`stats.ts`). */
  stats: Stats;
  /** The colossus's way: the route with its bends rounded (`colossus/path.ts`). */
  readonly colossusPath: Path;
  /** Steps done; the step being run while systems run. */
  step: number;
  readonly input: InputState;
  readonly wayfarer: WayfarerState;
  readonly colossus: ColossusState;
  /** The Wayfarer's weapon (`wayfarer/weapon.ts`). */
  readonly weapon: WeaponState;
  /** The Wayfarer's three skills (`wayfarer/skills/`). */
  readonly skills: SkillsState;
  /** The Wayfarer's distance band and the Wake's regeneration (`colossus/wake.ts`). */
  readonly wake: WakeState;
  /** The recall's hold and cooldown (`wayfarer/recall.ts`). */
  readonly recall: RecallState;
  /** The colossus's supports, in its data's order (`colossus/supports/`). */
  readonly supports: SupportState[];
  /** What the held upgrades built on its back and their shots in flight (`colossus/structures/`). */
  readonly structures: StructuresState;
  /** The Hollow's table and its caches (`hollow/`). */
  readonly hollow: HollowState;
  /** The map's script under way (`encounter/director.ts`). */
  readonly encounter: EncounterState;
  /** The siege's obstacle on the route, if the map has one (`colossus/obstacle.ts`). */
  readonly siege: SiegeState;
  /** Where the colossus stands while a boss lives, if the map has an arena and its script a boss (`colossus/arena.ts`). */
  readonly arena: ArenaState;
  /** The attacks warning, striking or resting, in the order they started (`attack/system.ts`). */
  readonly attacks: AttackState[];
  /** The id the next attack gets. */
  nextAttackId: number;
  /** The spits under way, from their warning to where they land (`projectiles/`). */
  readonly projectiles: ProjectileTable;
  /** The boons and upgrades held, in the order they were taken. */
  readonly boons: string[];
  readonly upgrades: string[];
  /** The Resonator: the bars filled, the offers made, the boon offer standing (`boons/`). */
  readonly resonator: ResonatorState;
  /** The map's sites: channels, finds, guards and what they gave (`sites/`). */
  readonly sites: SitesState;
  /** What lies about to be picked up, what was taken, the relic carried (`pickups/`). */
  readonly pickups: PickupsState;
  /** What the map counts, the Wayfarer's fall and lift, its summary once it ends (`objective/`). */
  readonly objective: ObjectiveState;
  /** The map has ended (`map_ended` was emitted; `objective.summary` says how). */
  ended: boolean;
  /** The lessons this run may teach and the one under way (`lessons/`). */
  readonly lessons: LessonsState;
  /** This step's events (read them after `step`). */
  readonly events: SimEvent[];
  readonly eventBuffer: EventBuffer;
  /** Named random streams, made on first use. */
  readonly streams: Map<string, Stream>;
}

function need<T>(table: ById<T>, id: string, kind: string): T {
  const value = Object.hasOwn(table, id) ? table[id] : undefined;
  if (value === undefined) throw new RangeError(`createWorld: no ${kind} "${id}" in the content`);
  return value;
}

function checkMap(map: SimMap): void {
  if (!(map.width > 0 && map.height > 0)) throw new RangeError(`createWorld: map ${map.id} has no size`);
  if (map.cells.length !== map.width * map.height)
    throw new RangeError(`createWorld: map ${map.id} has ${map.cells.length} cells, not width × height`);
  if (map.route.length < 2)
    throw new RangeError(`createWorld: map ${map.id} has a route of fewer than two points`);
  const inside = (p: Vec2) => p.x >= 0 && p.x <= map.width && p.z >= 0 && p.z <= map.height;
  if (!inside(map.start)) throw new RangeError(`createWorld: map ${map.id} starts outside itself`);
  if (!map.route.every(inside)) throw new RangeError(`createWorld: map ${map.id} has a route outside itself`);
}

/** A new world at step 0. Throws on a start naming content that is not there or a map that cannot be walked. */
export function createWorld({ map, content, seed, start }: WorldOptions): World {
  checkMap(map);
  need(content.wayfarers, start.wayfarer, 'wayfarer');
  need(content.colossi, start.colossus, 'colossus');
  for (const id of start.boons ?? []) need(content.boons, id, 'boon');
  for (const id of start.upgrades ?? []) need(content.upgrades, id, 'upgrade');
  // The effects of the upgrades and boons carried in, folded into the defs (stats.ts).
  const folded = foldStats(content, start, start.upgrades ?? [], start.boons ?? []);
  const wayfarerDef = folded.wayfarer;
  const colossusDef = folded.colossus;

  const colossusPath = pathFor(map.route, colossusDef);
  const pose = poseAt(colossusPath, 0);
  const feet: FootState[] = [];
  placeFeet(colossusPath, colossusDef, 0, false, feet);
  const vitality = start.vitality ?? colossusDef.vitality;
  const eventBuffer = createEventBuffer();
  const encounter = map.encounter === undefined ? null : need(content.encounters, map.encounter, 'encounter');
  const enemies: Enemy[] = [];
  for (const phase of encounter?.phases ?? [])
    for (const group of phase.groups)
      if (!enemies.some((e) => e.id === group.enemy))
        enemies.push(need(content.enemies, group.enemy, 'enemy'));
  // A boss's adds (hollow/boss/phases.ts) join the table after the script's own kinds.
  for (let k = 0; k < enemies.length; k++)
    for (const phase of enemies[k]?.phases ?? [])
      for (const add of phase.adds)
        if (!enemies.some((e) => e.id === add.enemy)) enemies.push(need(content.enemies, add.enemy, 'enemy'));
  const sites = buildSites(map.sites ?? [], content, start.discovered ?? [], enemies);
  const world: World = {
    rulesVersion: RULES_VERSION,
    seed: String(seed),
    map,
    content,
    start,
    wayfarerDef,
    colossusDef,
    stats: folded.stats,
    colossusPath,
    step: 0,
    input: createInputState(),
    wayfarer: {
      x: map.start.x,
      z: map.start.z,
      vx: 0,
      vz: 0,
      facing: 0,
      health: wayfarerDef.health,
      maxHealth: wayfarerDef.health,
      mercyUntil: -1,
      hurtAt: -1,
      kx: 0,
      kz: 0,
      knockSteps: 0,
    },
    colossus: {
      x: pose.x,
      z: pose.z,
      heading: pose.heading,
      distance: 0,
      speed: colossusDef.walkSpeed,
      arrived: false,
      feet,
      vitality: Math.min(Math.max(vitality, 0), colossusDef.vitality),
      maxVitality: colossusDef.vitality,
      energy: colossusDef.coreEnergy.max,
      maxEnergy: colossusDef.coreEnergy.max,
      zones: colossusDef.zones.map((z) => ({
        zone: z.zone,
        integrity: z.integrity,
        maxIntegrity: z.integrity,
        broken: false,
      })),
      stability: colossusDef.stability,
      maxStability: colossusDef.stability,
      staggerUntil: -1,
      hurtAt: -1,
    },
    weapon: createWeaponState({ wayfarerDef, content }),
    skills: createSkillsState({ wayfarerDef, content }),
    wake: createWakeState(
      bandAt(colossusDef.wake, (map.start.x - pose.x) ** 2 + (map.start.z - pose.z) ** 2),
    ),
    recall: createRecallState(),
    supports: createSupports({ colossusDef, content }),
    structures: createStructures({ colossusDef, content, upgrades: start.upgrades ?? [] }),
    hollow: createHollowState(map, enemies, (encounter?.cap ?? 0) + sites.guards),
    encounter: createEncounterState(encounter),
    siege: createSiege(map, colossusPath, encounter, colossusDef),
    arena: createArena(map, colossusPath, encounter, colossusDef),
    attacks: [],
    nextAttackId: 0,
    projectiles: createProjectiles((encounter?.cap ?? 0) + sites.guards),
    boons: [...(start.boons ?? [])],
    upgrades: [...(start.upgrades ?? [])],
    resonator: createResonator(),
    sites: createSitesState(sites.list),
    pickups: createPickups(content.resources),
    objective: createObjective(),
    ended: false,
    lessons: createLessons(content.lessons, start.lessonsSeen ?? []),
    events: eventBuffer.list,
    eventBuffer,
    streams: new Map(),
  };
  useFolded(world, folded);
  return world;
}

/**
 * The named random stream for a feature: `stream(world, 'offer')`, `stream(world, 'spawn:siege:2')`. Adding a
 * stream never shifts another (each is seeded from the world's seed and its own name).
 */
export function stream(world: World, name: string): Stream {
  let s = world.streams.get(name);
  if (!s) {
    s = new Stream(`${world.seed}/${name}`);
    world.streams.set(name, s);
  }
  return s;
}

/** Emits an event stamped with the current step. */
export function emit(
  world: World,
  type: EventType,
  x: number,
  z: number,
  extra?: { subject?: number; amount?: number; ref?: string; shape?: Shape },
): void {
  pushEvent(world.eventBuffer, { type, step: world.step, x, z, ...extra });
}
