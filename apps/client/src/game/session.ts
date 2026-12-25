// The session (docs/systems/client.md#the-session): owns the world, the accumulator and the input log. Each
// rendered frame gives it the time that passed; it runs whole 60 Hz steps with one InputFrame each, at most five
// to catch up after a long frame (then it drops the rest rather than stutter), and keeps the last two states so
// rendering can interpolate between them, with the events of the steps it ran (`events`). A hidden tab pauses it. A boon
// offer standing (docs/systems/progression.md#the-resonator) is answered by the session's `choice`: the live play waits
// on the boon screen (no steps; `choose` takes a card in one), a replay's or a script's own frames answer it, a
// development run may take its first card at once. No three and no DOM here: the play screen drives it (Play.tsx), the
// tests drive it by hand.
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
import { noteStep } from '../rendering/perf/stats';
import { createHudMemory, type HudMemory, noteEvents, type Projection, project } from './projection';
import { flightShare, flightTime } from './wake/look';

export type { Projection } from './projection';

/** One step, in seconds. */
export const STEP = 1 / 60;
/** Steps run at most in one rendered frame; past them the time is dropped. */
export const MAX_CATCH_UP = 5;

/**
 * Who answers a boon offer: `source` the frames themselves (a replay, a scripted player: the default), `wait` the
 * player on the boon screen (no steps while it stands; `choose`), `first` its first card at once (development's
 * `&boons=first`, the e2e driver's default: a full Resonator never stalls a spec about something else).
 */
export type OfferChoice = 'source' | 'wait' | 'first';

/** What rendering reads of one step's world: where the actors stand. */
export interface Snapshot {
  wayfarer: { x: number; z: number; facing: number; speed: number };
  /** `distance` walked (m) and `speed` (m/s): the colossus's gait is keyed to them (game/colossus/). */
  colossus: { x: number; z: number; heading: number; distance: number; speed: number };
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
  private held = false;
  private droppedFrames = 0;
  /**
   * The events of the steps run by the last `advance` (and by `tick` since), oldest first: what rendering reacts to
   * in this frame (hits, deaths, swings). The array is reused; the events are the simulation's own objects.
   */
  readonly events: SimEvent[] = [];
  /** What the HUD needs of the events past (projection.ts): updated after every step. */
  readonly memory: HudMemory;

  /** Steps per step of the clock (a replay plays at speed; card M2.D1). */
  private readonly speed: number;
  /** No step past this one (a replay stops at its last step). */
  private readonly until: number;
  /** Who answers a boon offer (`OfferChoice`). */
  private readonly choice: OfferChoice;
  /** The card `choose` asked for, carried by the next step's frame; −1: none. */
  private chosen = -1;
  /** The last recall: the step of its pull (−1: none) and where the Wayfarer stood before it (the flight's start). */
  private readonly pull = { at: -1, x: 0, z: 0 };

  /**
   * `source` gives each step's frame (the input, a scripted player, a replay); it is called once per step. `speed`
   * runs that many steps per clock step; `until` stops the world at that step; `choice` answers a boon offer.
   */
  constructor(
    options: WorldOptions,
    source: (world: World) => InputFrame,
    {
      speed = 1,
      until = MAX_LOG_STEPS,
      choice = 'source',
    }: { speed?: number; until?: number; choice?: OfferChoice } = {},
  ) {
    this.options = options;
    this.world = createWorld(options);
    this.log = createLog();
    this.source = source;
    this.speed = speed;
    this.until = Math.min(until, MAX_LOG_STEPS);
    this.choice = choice;
    this.current = snap(this.world);
    this.previous = snap(this.world);
    this.drawn = snap(this.world);
    this.memory = createHudMemory(this.world);
  }

  /** Stopped: a hidden tab or the player's pause. */
  get paused(): boolean {
    return this.hidden || this.held;
  }

  /** A boon offer stands and the player answers it on the boon screen: no steps until `choose`. */
  get choosing(): boolean {
    return this.choice === 'wait' && this.world.resonator.offer !== null;
  }

  /**
   * The player took card `index` of the offer standing: one step now carries it (the source's frame with `choose`),
   * and the clock starts afresh after. Nothing when no offer stands or the card is not there.
   */
  choose(index: number): void {
    const offer = this.world.resonator.offer;
    if (!offer || !(index >= 0 && index < offer.length)) return;
    this.chosen = index;
    this.tick();
    this.chosen = -1;
    this.acc = 0;
  }

  /** The player's pause (the HUD's button, Esc or P): no steps run while it holds; the clock starts afresh after. */
  setPaused(paused: boolean): void {
    this.held = paused;
    this.acc = 0;
  }

  /** A hidden tab pauses; coming back starts the clock afresh (the time away is not caught up). */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.acc = 0;
  }

  /** The time since the last rendered frame, in seconds; returns the steps run. */
  advance(dt: number): number {
    this.events.length = 0;
    if (this.paused || !(dt > 0)) return 0;
    if (this.choosing) {
      this.acc = 0;
      return 0;
    }
    this.acc += dt * this.speed;
    let n = 0;
    while (this.acc >= STEP && n < MAX_CATCH_UP * this.speed && !this.choosing) {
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
    if (this.world.step >= this.until) return;
    const given = sanitizeFrame(this.source(this.world));
    const first = this.choice === 'first' && this.world.resonator.offer !== null && given.choose < 0;
    const pick = this.chosen >= 0 ? this.chosen : first ? 0 : -1;
    const frame = pick >= 0 ? { ...given, choose: pick } : given;
    recordFrame(this.log, frame);
    const t0 = performance.now();
    step(this.world, frame);
    const t1 = performance.now();
    noteStep(t1 - t0, t1);
    for (const e of this.world.events) {
      this.events.push(e);
      if (e.type === 'recalled') {
        this.pull.at = e.step;
        this.pull.x = this.current.wayfarer.x;
        this.pull.z = this.current.wayfarer.z;
      }
    }
    noteEvents(this.memory, this.world, this.world.events);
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
    // The recall's flight (card M5.C4): the simulation set it down in one step; drawn along the way from where it stood.
    const k = this.flight;
    if (k >= 0) {
      const e = flightShare(k);
      const dx = d.wayfarer.x - this.pull.x;
      const dz = d.wayfarer.z - this.pull.z;
      d.wayfarer.x = this.pull.x + dx * e;
      d.wayfarer.z = this.pull.z + dz * e;
      if (dx !== 0 || dz !== 0) d.wayfarer.facing = Math.atan2(dx, dz);
      d.wayfarer.speed = 0;
    }
    return d;
  }

  /** How far through the recall's flight the screen is, 0 to 1 (wake/look.ts `flightTime`); −1: no flight now. */
  get flight(): number {
    return this.pull.at < 0 ? -1 : flightTime(this.now - this.pull.at);
  }

  /** The world in brief (projection.ts), freshly written. */
  projection(): Projection {
    return project(this.world, this.memory, {
      paused: this.paused,
      logged: this.log.steps,
      dropped: this.droppedFrames,
    });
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
