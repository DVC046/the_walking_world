// A saved replay (card M2.D1, docs/systems/testing.md#replays), development builds only: what a run needs to be
// played again (the rules version, the map and its layout, the seed, the input log and the dev panel's cheats) and
// what it came to (its steps and hash). The pause menu's "Save a replay" writes one (save.ts); `?replay=<url>` plays
// one back at speed (ReplayLoad.tsx); e2e/fixtures/replay.ts plays one in Node. No three, no React, no DOM.
import {
  createWorld,
  decodeLog,
  hashWorld,
  type InputFrame,
  LogError,
  logFrames,
  RULES_VERSION,
  type World,
} from '@ww/game-core';
import { withLessons } from '../../game/lessons/teach';
import type { Sample } from '../../game/sample';
import { type Layout, playSample } from '../../game/sample';
import {
  applyCheat,
  type CheatEntry,
  createCheatState,
  decodeCheats,
  holdCheats,
  playWithCheats,
} from '../cheats';

/** The file's format, its first field. */
export const REPLAY_FORMAT = 'ww-replay/1';
/** Steps a replay plays per step of the clock. */
export const REPLAY_SPEED = 4;

export interface Replay {
  readonly format: typeof REPLAY_FORMAT;
  /** `RULES_VERSION` when it was recorded: another version plays another game. */
  readonly rules: number;
  /** The sample `?play` named (game/sample.ts): `causeway` or a map's id. */
  readonly map: string;
  readonly seed: string;
  readonly layout: Layout;
  /** `&crowd=<n>`, or null. */
  readonly crowd: number | null;
  /**
   * A journey's first map teaches the lessons (card M5.C5): those its profile had seen, or null when the run taught
   * none. Absent from the files before them (none).
   */
  readonly lessons: readonly string[] | null;
  /** The steps played and the world's hash after them. */
  readonly steps: number;
  readonly hash: string;
  /** The input log (`encodeLog`) and the cheat script (`encodeCheats`). */
  readonly log: string;
  readonly cheats: string;
}

export class ReplayError extends Error {
  override name = 'ReplayError';
}

/** The replay of a run on `sample` with `log` and `cheats`, its world now at `steps` with `hash`. */
export function makeReplay(
  sample: Sample,
  run: { log: string; cheats: string; steps: number; hash: string },
): Replay {
  return {
    format: REPLAY_FORMAT,
    rules: RULES_VERSION,
    map: sample.name,
    seed: String(sample.options.seed),
    layout: sample.layout,
    crowd: sample.crowd,
    lessons: sample.options.content.lessons ? [...(sample.options.start.lessonsSeen ?? [])] : null,
    ...run,
  };
}

export function encodeReplay(r: Replay): string {
  return `${JSON.stringify(r, null, 1)}\n`;
}

const isText = (v: unknown): v is string => typeof v === 'string';
const isWhole = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** Reads a replay file; throws `ReplayError` on anything `encodeReplay` would not write, or another rules version. */
export function decodeReplay(text: string): Replay {
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(text);
  } catch {
    throw new ReplayError('not JSON');
  }
  if (!r || typeof r !== 'object' || r.format !== REPLAY_FORMAT)
    throw new ReplayError(`not ${REPLAY_FORMAT}`);
  const { rules, map, seed, layout, crowd, steps, hash, log, cheats } = r;
  if (!isWhole(rules) || !isText(map) || !isText(seed) || !isWhole(steps) || !isText(hash) || !isText(log))
    throw new ReplayError('a field is missing or wrong');
  if (layout !== 'seeded' && layout !== 'fixed') throw new ReplayError(`no layout '${String(layout)}'`);
  if (crowd !== null && !isWhole(crowd)) throw new ReplayError('the crowd is not a count');
  if (!isText(cheats)) throw new ReplayError('no cheat script');
  const lessons = r.lessons ?? null;
  if (lessons !== null && !(Array.isArray(lessons) && lessons.every(isText)))
    throw new ReplayError('the lessons are not ids');
  if (rules !== RULES_VERSION)
    throw new ReplayError(`recorded under rules ${rules}; this build plays rules ${RULES_VERSION}`);
  try {
    if (decodeLog(log).steps !== steps) throw new ReplayError(`the log is not ${steps} steps`);
    decodeCheats(cheats);
  } catch (e) {
    if (e instanceof ReplayError) throw e;
    throw new ReplayError(e instanceof LogError || e instanceof RangeError ? e.message : String(e));
  }
  return { format: REPLAY_FORMAT, rules, map, seed, layout, crowd, lessons, steps, hash, log, cheats };
}

/** The search `playSample` reads for the replay's map. */
export function replaySearch(r: Replay): string {
  const q = new URLSearchParams({ play: r.map, seed: r.seed, layout: r.layout });
  if (r.crowd !== null) q.set('crowd', String(r.crowd));
  return `?${q}`;
}

/** The replay's sample, or throws. */
export function replaySample(r: Replay): Sample {
  const built = playSample(replaySearch(r));
  if ('problems' in built) throw new ReplayError(`no map '${r.map}': ${built.problems.join('; ')}`);
  return r.lessons ? { ...built, options: withLessons(built.options, r.lessons) } : built;
}

/** Plays the replay headless (Node or the browser): its world's hash and steps at the end. */
export function playReplay(r: Replay): { hash: string; steps: number } {
  const world = createWorld(replaySample(r).options);
  playWithCheats(world, decodeLog(r.log), decodeCheats(r.cheats));
  return { hash: hashWorld(world), steps: world.step };
}

/**
 * The session's source for a replay: each step's frame from the log, the cheats applied before their steps as
 * `playWithCheats` does; past the log, a still frame (the session stops there: its `until`).
 */
export function replaySource(r: Replay): (world: World) => InputFrame {
  const frames = [...logFrames(decodeLog(r.log))];
  const entries: readonly CheatEntry[] = decodeCheats(r.cheats);
  const state = createCheatState();
  const still: InputFrame = { x: 0, y: 0, ax: 0, ay: 0, buttons: 0, choose: -1 };
  let next = 0;
  return (world) => {
    for (let e = entries[next]; e !== undefined && e.step === world.step; e = entries[++next])
      applyCheat(world, state, e.cheat);
    holdCheats(world, state);
    return frames[world.step] ?? still;
  };
}
