// A map's play replayed (ADR 0002): the map, the content, the seed, the start and the log give the end state, in
// the browser, in Node and in the slow tests alike. `run` is `step` over the log's frames and nothing else, so a
// log recorded while playing step by step replays to the same hash.
import { hashWorld } from './hash';
import { checkLog, decodeLog, type InputLog, logFrames } from './log';
import { step } from './step';
import { createWorld, type World, type WorldOptions } from './world';

export interface RunOptions extends WorldOptions {
  /** The log, or its text (decoded strictly: a bad one throws `LogError`). */
  readonly log: InputLog | string;
}

export interface RunResult {
  /** The world after the log's last step. */
  readonly world: World;
  /** `hashWorld` of it. */
  readonly hash: string;
}

/** Builds the world and plays every frame of the log, one step each. */
export function run({ log, ...options }: RunOptions): RunResult {
  const input = typeof log === 'string' ? decodeLog(log) : log;
  if (typeof log !== 'string') checkLog(input);
  const world = createWorld(options);
  for (const frame of logFrames(input)) step(world, frame);
  return { world, hash: hashWorld(world) };
}
