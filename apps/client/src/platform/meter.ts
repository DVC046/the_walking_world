// The meter of the playtest numbers (card M5.D3, docs/systems/settings.md#playtest-numbers): what a map counted, read
// from the world between the steps (it wraps the session's frame source, so the simulation is untouched), and the map
// in brief at its end or when the player leaves it, handed to metrics.ts. Made only when the build names an address.
import { type InputFrame, inFight, type World } from '@ww/game-core';
import { type MapMetrics, METRICS_MAX_LOG, METRICS_VERSION, STEPS_PER_SECOND } from '@ww/shared/schemas';
import type { Session } from '../game/session';
import { perfStats } from '../rendering/perf/stats';
import { useSettings } from '../settings/settings';
import { installId, metricsAddress, sendMetrics } from './metrics';

/** What a map counted so far, step by step. */
export interface Meter {
  /** The last step read (0: none yet). */
  seen: number;
  quiet: number;
  outside: number;
  far: number;
  marks: number;
  fightMarks: number;
  sites: number;
  readonly supports: Set<string>;
  /** The frame's per-second means summed and counted, and the slowest frame seen, in ms. */
  frameSum: number;
  frames: number;
  worstMs: number;
  /** A summary went (or was refused): a map reports once. */
  sent: boolean;
}

export function createMeter(): Meter {
  return {
    seen: 0,
    quiet: 0,
    outside: 0,
    far: 0,
    marks: 0,
    fightMarks: 0,
    sites: 0,
    supports: new Set(),
    frameSum: 0,
    frames: 0,
    worstMs: 0,
    sent: false,
  };
}

/** Reads the step the world last ran: its state and its events (as the scripted players' `playOut` measures). */
export function readStep(meter: Meter, world: World): void {
  if (world.step <= meter.seen) return;
  meter.seen = world.step;
  const fight = inFight(world);
  if (!fight) meter.quiet++;
  for (const e of world.events) {
    if (e.type === 'mark_placed') {
      meter.marks++;
      if (fight) meter.fightMarks++;
    } else if (e.type === 'site_found') meter.sites++;
    else if (e.type === 'support_fired' && e.ref) meter.supports.add(e.ref);
  }
  const w = world.wayfarer;
  const c = world.colossus;
  const d2 = (w.x - c.x) ** 2 + (w.z - c.z) ** 2;
  const wake = world.colossusDef.wake;
  if (d2 > wake.radius ** 2) meter.outside++;
  if (d2 > wake.far ** 2) meter.far++;
  // The frame, once a second of steps (the canvas publishes its numbers once a second).
  if (world.step % STEPS_PER_SECOND === 0) {
    const p = perfStats();
    if (p.frames > 0 && p.frameMs > 0) {
      meter.frameSum += p.frameMs;
      meter.frames++;
      meter.worstMs = Math.max(meter.worstMs, p.worstMs);
    }
  }
}

/** The frame source with the meter reading the world before each step's frame (the step before's result). */
export function metered(meter: Meter, source: (world: World) => InputFrame): (world: World) => InputFrame {
  return (world) => {
    readStep(meter, world);
    return source(world);
  };
}

/** The map's place in its journey. */
export interface MapPlace {
  readonly leg: number;
  readonly legs: number;
}

/** What a summary needs beside the world: the install's id, the build, and the log and hash for a replay. */
export interface SummaryOf {
  readonly id: string;
  readonly build: string;
  readonly log: () => string;
  readonly hash: () => string;
}

const share = (n: number, of: number) => (of > 0 ? Math.min(1, n / of) : 0);
const round = (n: number, places = 4) => Math.round(n * 10 ** places) / 10 ** places;

/** The map in brief, now: its last step read; left when it has not ended. */
export function summarize(meter: Meter, world: World, place: MapPlace, of: SummaryOf): MapMetrics {
  readStep(meter, world);
  const steps = world.step;
  const summary = world.ended ? world.objective.summary : null;
  const outcome = summary?.outcome ?? 'left';
  const log = outcome === 'fallen' ? of.log() : '';
  return {
    v: METRICS_VERSION,
    id: of.id,
    build: of.build.slice(0, 40),
    map: world.map.id,
    leg: place.leg,
    legs: Math.max(1, place.legs),
    outcome,
    ...(summary?.fell === undefined ? {} : { fell: summary.fell }),
    seconds: round(steps / STEPS_PER_SECOND, 2),
    marks: meter.marks,
    fightMarks: meter.fightMarks,
    fightSeconds: round((steps - meter.quiet) / STEPS_PER_SECOND, 2),
    quiet: round(share(meter.quiet, steps)),
    outside: round(share(meter.outside, steps)),
    far: round(share(meter.far, steps)),
    recalls: world.recall.count,
    sites: meter.sites,
    supports: [...meter.supports].sort(),
    upgrades: world.upgrades.length,
    boons: world.boons.length,
    frameMs: meter.frames > 0 ? round(meter.frameSum / meter.frames, 2) : 0,
    worstMs: round(meter.worstMs, 2),
    ...(log && log.length <= METRICS_MAX_LOG
      ? {
          replay: {
            seed: String(world.seed),
            start: structuredClone(world.start) as NonNullable<MapMetrics['replay']>['start'],
            steps,
            log,
            hash: of.hash(),
          },
        }
      : {}),
  };
}

const meters = new WeakMap<Session, Meter>();

/** The meter a session's frame source was wrapped with (`metered`). */
export function attachMeter(session: Session, meter: Meter): void {
  meters.set(session, meter);
}

/** The map's end or the player leaving it: its summary sent once, when the player opted in. */
export function reportMap(session: Session, place: MapPlace): boolean {
  const meter = meters.get(session);
  if (!meter || meter.sent) return false;
  meter.sent = true;
  const enabled = useSettings.getState().metrics;
  const url = metricsAddress();
  if (!enabled || !url) return false;
  const payload = summarize(meter, session.world, place, {
    id: installId(),
    build: __APP_VERSION__,
    log: () => session.logText(),
    hash: () => session.hash(),
  });
  return sendMetrics(payload, { enabled, url });
}
