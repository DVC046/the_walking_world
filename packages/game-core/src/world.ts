// The world (docs/systems/simulation.md): plain state, built from a map, the content, a seed and a starting
// state. Content arrives as an argument, never by importing @ww/game-data; no content id is named in code
// (ADR 0013): the start names the Wayfarer and the colossus, the data names the rest.
import { datan2, Rng, type Vec2 } from '@ww/shared';
import type {
  Boon,
  Colossus,
  Discovery,
  Encounter,
  Enemy,
  Memory,
  Resource,
  Skill,
  Structure,
  Support,
  Upgrade,
  Wayfarer,
  Weapon,
} from '@ww/shared/schemas';
import { createEventBuffer, type EventBuffer, type EventType, pushEvent, type SimEvent } from './events';
import { createInputState, type InputState } from './input';

/**
 * The rules' version. Raise it whenever a change alters a run (the same seed, content and frames giving a
 * different hash), re-pin the golden hashes and say why in the commit (docs/lanes/A-rules-and-simulation.md).
 */
export const RULES_VERSION = 2;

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
  /** A worldgen `FLOOR` per cell, row by row from the south (`floor(z) * width + floor(x)`); cliff and ruin block. */
  readonly cells: Uint8Array;
}

/** The state a map starts from: who walks it and what the journey carried in (docs/game/10-journey.md). */
export interface WorldStart {
  readonly wayfarer: string;
  readonly colossus: string;
  readonly upgrades?: readonly string[];
  readonly boons?: readonly string[];
  /** The colossus's vitality carried from the last map; full when left out. */
  readonly vitality?: number;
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
}

export interface ColossusState {
  x: number;
  z: number;
  /** In radians from north (+z) towards east (+x). */
  heading: number;
  /** How far along the route it has walked, in m. */
  distance: number;
  vitality: number;
  maxVitality: number;
  energy: number;
  maxEnergy: number;
}

export interface World {
  readonly rulesVersion: number;
  readonly seed: string;
  readonly map: SimMap;
  readonly content: Content;
  readonly start: WorldStart;
  readonly wayfarerDef: Wayfarer;
  readonly colossusDef: Colossus;
  /** Steps done; the step being run while systems run. */
  step: number;
  readonly input: InputState;
  readonly wayfarer: WayfarerState;
  readonly colossus: ColossusState;
  /** The boons and upgrades held, in the order they were taken. */
  readonly boons: string[];
  readonly upgrades: string[];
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
  const wayfarerDef = need(content.wayfarers, start.wayfarer, 'wayfarer');
  const colossusDef = need(content.colossi, start.colossus, 'colossus');
  for (const id of start.boons ?? []) need(content.boons, id, 'boon');
  for (const id of start.upgrades ?? []) need(content.upgrades, id, 'upgrade');

  const [r0, r1] = map.route as [Vec2, Vec2];
  const vitality = start.vitality ?? colossusDef.vitality;
  const eventBuffer = createEventBuffer();
  return {
    rulesVersion: RULES_VERSION,
    seed: String(seed),
    map,
    content,
    start,
    wayfarerDef,
    colossusDef,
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
    },
    colossus: {
      x: r0.x,
      z: r0.z,
      heading: datan2(r1.x - r0.x, r1.z - r0.z),
      distance: 0,
      vitality: Math.min(Math.max(vitality, 0), colossusDef.vitality),
      maxVitality: colossusDef.vitality,
      energy: colossusDef.coreEnergy.max,
      maxEnergy: colossusDef.coreEnergy.max,
    },
    boons: [...(start.boons ?? [])],
    upgrades: [...(start.upgrades ?? [])],
    events: eventBuffer.list,
    eventBuffer,
    streams: new Map(),
  };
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
  extra?: { subject?: number; amount?: number; ref?: string },
): void {
  pushEvent(world.eventBuffer, { type, step: world.step, x, z, ...extra });
}
