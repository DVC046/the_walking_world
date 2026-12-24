// The session (docs/systems/client.md#the-session): owns the world, the accumulator and the input log. Each
// rendered frame gives it the time that passed; it runs whole 60 Hz steps with one InputFrame each, at most five
// to catch up after a long frame (then it drops the rest rather than stutter), and keeps the last two states so
// rendering can interpolate between them, with the events of the steps it ran (`events`). A hidden tab pauses it. No three and no DOM here: the play screen
// drives it (Play.tsx), the tests drive it by hand.
import {
  createLog,
  createWorld,
  encodeLog,
  hashWorld,
  type InputFrame,
  type InputLog,
  MAX_LOG_STEPS,
  recordFrame,
  type SimEvent,
  sanitizeFrame,
  step,
  type World,
  type WorldOptions,
} from '@ww/game-core';

/** One step, in seconds. */
export const STEP = 1 / 60;
/** Steps run at most in one rendered frame; past them the time is dropped. */
export const MAX_CATCH_UP = 5;

/** What rendering reads of one step's world: where the actors stand. */
export interface Snapshot {
  wayfarer: { x: number; z: number; facing: number; speed: number };
  /** `distance` walked (m) and `speed` (m/s): the colossus's gait is keyed to them (game/colossus/). */
  colossus: { x: number; z: number; heading: number; distance: number; speed: number };
}

/** The world in brief, for the dev handle and later the HUD (written on demand, never the world itself). */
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
  wayfarer: { x: number; z: number; facing: number };
  colossus: { x: number; z: number; heading: number; distance: number; arrived: boolean };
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

function snap(world: World, into?: Snapshot): Snapshot {
  const w = world.wayfarer;
  const c = world.colossus;
  const s = into ?? {
    wayfarer: { x: 0, z: 0, facing: 0, speed: 0 },
    colossus: { x: 0, z: 0, heading: 0, distance: 0, speed: 0 },
  };
  s.wayfarer.x = w.x;
  s.wayfarer.z = w.z;
  s.wayfarer.facing = w.facing;
  s.wayfarer.speed = Math.hypot(w.vx, w.vz);
  s.colossus.x = c.x;
  s.colossus.z = c.z;
  s.colossus.heading = c.heading;
  s.colossus.distance = c.distance;
  s.colossus.speed = c.speed;
  return s;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The shorter way round from `a` to `b`, `t` of it. */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

export class Session {
  readonly world: World;
  readonly log: InputLog;
  private readonly options: WorldOptions;
  private readonly source: (world: World) => InputFrame;
  private previous: Snapshot;
  private current: Snapshot;
  private readonly drawn: Snapshot;
  private acc = 0;
  private hidden = false;
  private droppedFrames = 0;
  /**
   * The events of the steps run by the last `advance` (and by `tick` since), oldest first: what rendering reacts to
   * in this frame (hits, deaths, swings). The array is reused; the events are the simulation's own objects.
   */
  readonly events: SimEvent[] = [];

  /** `source` gives each step's frame (the input, a scripted player); it is called once per step. */
  constructor(options: WorldOptions, source: (world: World) => InputFrame) {
    this.options = options;
    this.world = createWorld(options);
    this.log = createLog();
    this.source = source;
    this.current = snap(this.world);
    this.previous = snap(this.world);
    this.drawn = snap(this.world);
  }

  get paused(): boolean {
    return this.hidden;
  }

  /** A hidden tab pauses; coming back starts the clock afresh (the time away is not caught up). */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.acc = 0;
  }

  /** The time since the last rendered frame, in seconds; returns the steps run. */
  advance(dt: number): number {
    this.events.length = 0;
    if (this.hidden || !(dt > 0)) return 0;
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < MAX_CATCH_UP) {
      this.tick();
      this.acc -= STEP;
      n++;
    }
    if (this.acc >= STEP) {
      this.acc = 0;
      this.droppedFrames++;
    }
    return n;
  }

  /** One step now, whatever the clock (tests, a scripted run). */
  tick(): void {
    if (this.log.steps >= MAX_LOG_STEPS) return;
    const frame = sanitizeFrame(this.source(this.world));
    recordFrame(this.log, frame);
    step(this.world, frame);
    for (const e of this.world.events) this.events.push(e);
    const was = this.previous;
    this.previous = this.current;
    this.current = snap(this.world, was);
  }

  /** How far the clock is between the last step and the next, 0 to 1. */
  get alpha(): number {
    return Math.min(1, this.acc / STEP);
  }

  /**
   * The time drawn now, in steps: between the last two steps' states by `alpha`. A warning that started on step `w`
   * and strikes on `s` is `(now − w) / (s − w)` filled, and whole once its strike's step has run.
   */
  get now(): number {
    return this.world.step - 1 + this.alpha;
  }

  /** The actors as drawn now: between the last two steps by `alpha`. The object is reused: read, don't keep. */
  view(): Snapshot {
    const a = this.alpha;
    const p = this.previous;
    const c = this.current;
    const d = this.drawn;
    d.wayfarer.x = lerp(p.wayfarer.x, c.wayfarer.x, a);
    d.wayfarer.z = lerp(p.wayfarer.z, c.wayfarer.z, a);
    d.wayfarer.facing = lerpAngle(p.wayfarer.facing, c.wayfarer.facing, a);
    d.wayfarer.speed = lerp(p.wayfarer.speed, c.wayfarer.speed, a);
    d.colossus.x = lerp(p.colossus.x, c.colossus.x, a);
    d.colossus.z = lerp(p.colossus.z, c.colossus.z, a);
    d.colossus.heading = lerpAngle(p.colossus.heading, c.colossus.heading, a);
    d.colossus.distance = lerp(p.colossus.distance, c.colossus.distance, a);
    d.colossus.speed = lerp(p.colossus.speed, c.colossus.speed, a);
    return d;
  }

  projection(): Projection {
    const { map, wayfarer: w, colossus: c } = this.world;
    const length = 'length' in map && typeof map.length === 'number' ? map.length : 0;
    return {
      map: {
        id: map.id,
        width: map.width,
        height: map.height,
        start: { ...map.start },
        route: map.route.map((p) => ({ x: p.x, z: p.z })),
        length,
      },
      step: this.world.step,
      wayfarer: { x: w.x, z: w.z, facing: w.facing },
      colossus: { x: c.x, z: c.z, heading: c.heading, distance: c.distance, arrived: c.arrived },
      hollow: this.world.hollow.table.alive,
      warnings: this.world.attacks.reduce((n, a) => (a.struck ? n : n + 1), 0),
      ended: this.world.ended,
      paused: this.hidden,
      logged: this.log.steps,
      dropped: this.droppedFrames,
    };
  }

  /** The log as text (`encodeLog`): with the map, the content, the seed and the start it replays this run. */
  logText(): string {
    return encodeLog(this.log);
  }

  /** `hashWorld` of the world now (a replay of `logText()` gives the same). */
  hash(): string {
    return hashWorld(this.world);
  }

  /** The seed and the start the world was made from (with the log, a replay's inputs). */
  get seed(): string | number {
    return this.options.seed;
  }
}
