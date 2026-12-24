// The input log (ADR 0002, docs/systems/simulation.md#the-input-log): a map's play is its seed, its start and the
// frames of its steps, so a bug, a replay or a golden run is a short text. Frames are stored packed (`packFrame`) as
// runs of equal frames. The text is canonical (one log, one text) and bounded; `decodeLog` refuses anything else,
// since a log can come from a file, a save or a stranger.
import { type InputFrame, packFrame, unpackFrame } from './input';

/** The text's format, its first token: raise it (and keep reading the old one) if the text ever changes. */
export const LOG_FORMAT = 'w1';

/** The most steps a log holds: an hour at 60 Hz (a map takes minutes; a pause still records a frame a step). */
export const MAX_LOG_STEPS = 60 * 60 * 60;

/** The biggest packed frame (`packFrame` uses 41 bits). */
const MAX_PACKED = 2 ** 41 - 1;

/** The longest text: a run in every step, each at most 8 digits of frame, `*` and 6 of count, and `,`. */
export const MAX_LOG_CHARS = LOG_FORMAT.length + 1 + MAX_LOG_STEPS * 16;

/** A run of `count` equal steps playing the packed frame `frame`. */
export interface LogRun {
  readonly frame: number;
  readonly count: number;
}

/** Frames as runs; `steps` is the sum of the counts. Grow one with `recordFrame`. */
export interface InputLog {
  readonly runs: LogRun[];
  steps: number;
}

/** A log that is not one: bad syntax, a frame out of its limits, a text that is not canonical, too long. */
export class LogError extends Error {
  override name = 'LogError';
}

export function createLog(): InputLog {
  return { runs: [], steps: 0 };
}

/** Appends one step's frame (sanitized, as `step` sees it). Throws `LogError` past `MAX_LOG_STEPS`. */
export function recordFrame(log: InputLog, frame: InputFrame): void {
  if (log.steps >= MAX_LOG_STEPS) throw new LogError(`the log is full (${MAX_LOG_STEPS} steps)`);
  const packed = packFrame(frame);
  const last = log.runs.at(-1);
  if (last && last.frame === packed) log.runs[log.runs.length - 1] = { frame: packed, count: last.count + 1 };
  else log.runs.push({ frame: packed, count: 1 });
  log.steps++;
}

/** A log of these frames, one per step. */
export function logOf(frames: Iterable<InputFrame>): InputLog {
  const log = createLog();
  for (const f of frames) recordFrame(log, f);
  return log;
}

/** Every frame of the log in step order. */
export function* logFrames(log: InputLog): Generator<InputFrame> {
  for (const run of log.runs) {
    const frame = unpackFrame(run.frame);
    for (let i = 0; i < run.count; i++) yield frame;
  }
}

/** `w1;` then the runs, `,` between: a frame in base 36, then `*count` in base 36 when the run is longer than one. */
export function encodeLog(log: InputLog): string {
  checkRuns(log.runs);
  const parts = log.runs.map((r) =>
    r.count === 1 ? r.frame.toString(36) : `${r.frame.toString(36)}*${r.count.toString(36)}`,
  );
  return `${LOG_FORMAT};${parts.join(',')}`;
}

const TOKEN = /^[0-9a-z]{1,9}$/;

/** A base-36 whole number written as `toString(36)` writes it (no sign, no leading zero), or `LogError`. */
function base36(token: string, what: string, at: number): number {
  const n = TOKEN.test(token) ? Number.parseInt(token, 36) : Number.NaN;
  if (!Number.isSafeInteger(n) || n.toString(36) !== token)
    throw new LogError(`run ${at}: bad ${what} "${token.slice(0, 12)}"`);
  return n;
}

/** Reads a log's text. Throws `LogError` on anything `encodeLog` would not have written, or past the bounds. */
export function decodeLog(text: string): InputLog {
  if (typeof text !== 'string') throw new LogError('a log is text');
  if (text.length > MAX_LOG_CHARS) throw new LogError(`the log is longer than ${MAX_LOG_CHARS} characters`);
  const head = `${LOG_FORMAT};`;
  if (!text.startsWith(head)) throw new LogError(`not a ${LOG_FORMAT} log`);
  const body = text.slice(head.length);
  const runs: LogRun[] = [];
  if (body !== '') {
    const tokens = body.split(',');
    if (tokens.length > MAX_LOG_STEPS) throw new LogError(`more than ${MAX_LOG_STEPS} runs`);
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i] as string;
      const star = token.indexOf('*');
      const frame = base36(star < 0 ? token : token.slice(0, star), 'frame', i);
      const count = star < 0 ? 1 : base36(token.slice(star + 1), 'count', i);
      if (star >= 0 && count < 2) throw new LogError(`run ${i}: a count of ${count} written out`);
      runs.push({ frame, count });
    }
  }
  const steps = checkRuns(runs);
  return { runs, steps };
}

/** Throws `LogError` unless the log is one `encodeLog` writes and its `steps` is its runs' sum (a log from elsewhere). */
export function checkLog(log: InputLog): void {
  if (!log || !Array.isArray(log.runs)) throw new LogError('not a log');
  if (checkRuns(log.runs) !== log.steps)
    throw new LogError(`the log counts ${log.steps} steps, its runs another`);
}

/** The runs' steps; `LogError` unless every frame is canonical, every count 1.., neighbours differ, within the bounds. */
function checkRuns(runs: readonly LogRun[]): number {
  let steps = 0;
  for (let i = 0; i < runs.length; i++) {
    const { frame, count } = runs[i] as LogRun;
    if (
      !Number.isSafeInteger(frame) ||
      frame < 0 ||
      frame > MAX_PACKED ||
      packFrame(unpackFrame(frame)) !== frame
    )
      throw new LogError(`run ${i}: not a frame`);
    if (!Number.isSafeInteger(count) || count < 1) throw new LogError(`run ${i}: a count of ${count}`);
    if (i > 0 && (runs[i - 1] as LogRun).frame === frame)
      throw new LogError(`run ${i}: the same frame as the run before`);
    steps += count;
    if (steps > MAX_LOG_STEPS) throw new LogError(`more than ${MAX_LOG_STEPS} steps`);
  }
  return steps;
}
