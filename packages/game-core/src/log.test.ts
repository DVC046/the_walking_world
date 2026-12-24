// The input log (card M0.A5): runs of equal frames, one canonical text, bounded, strict on anything else.
import { describe, expect, it } from 'vitest';
import { type InputFrame, NEUTRAL_FRAME, packFrame, sanitizeFrame } from './input';
import {
  checkLog,
  createLog,
  decodeLog,
  encodeLog,
  LOG_FORMAT,
  LogError,
  logFrames,
  logOf,
  MAX_LOG_CHARS,
  MAX_LOG_STEPS,
  recordFrame,
} from './log';

const RIGHT: InputFrame = { ...NEUTRAL_FRAME, x: 127 };
const MARK: InputFrame = { ...NEUTRAL_FRAME, x: 127, buttons: 4, ax: -12, ay: 30 };
const CHOOSE: InputFrame = { ...NEUTRAL_FRAME, choose: 2 };

describe('the input log', () => {
  it('stores runs of equal frames and gives them back in step order', () => {
    const frames = [RIGHT, RIGHT, RIGHT, MARK, RIGHT, CHOOSE, CHOOSE, NEUTRAL_FRAME];
    const log = logOf(frames);
    expect(log.steps).toBe(8);
    expect(log.runs.map((r) => r.count)).toEqual([3, 1, 1, 2, 1]);
    expect([...logFrames(log)]).toEqual(frames.map(sanitizeFrame));
  });

  it('records frames as the step sees them: sanitized, so a messy frame and its clean one are one run', () => {
    const log = createLog();
    recordFrame(log, { ...RIGHT, x: 300, buttons: 4 | 128 });
    recordFrame(log, { ...RIGHT, buttons: 4 });
    expect(log.runs).toEqual([{ frame: packFrame({ ...RIGHT, buttons: 4 }), count: 2 }]);
  });

  it('round-trips through its text, and the text is canonical', () => {
    const log = logOf([RIGHT, RIGHT, MARK, ...Array(500).fill(NEUTRAL_FRAME)]);
    const text = encodeLog(log);
    expect(text.startsWith(`${LOG_FORMAT};`)).toBe(true);
    expect(decodeLog(text)).toEqual(log);
    expect(encodeLog(decodeLog(text))).toBe(text);
    expect(encodeLog(createLog())).toBe(`${LOG_FORMAT};`);
    expect(decodeLog(`${LOG_FORMAT};`)).toEqual(createLog());
  });

  it('keeps a long steady run short', () => {
    const text = encodeLog(logOf(Array(36_000).fill(RIGHT)));
    expect(text.length).toBeLessThan(20);
  });

  it('refuses malformed text', () => {
    const f = packFrame(RIGHT).toString(36);
    const g = packFrame(MARK).toString(36);
    const bad = [
      '',
      'w2;',
      `w1${f}`,
      `w1;${f},`,
      `w1;,${f}`,
      `w1; ${f}`,
      `w1;${f}*`,
      `w1;${f}*0`,
      `w1;${f}*1`, // a run of one has no count
      `w1;${f}*-3`,
      `w1;${f}*2.5`,
      `w1;0${f}`, // a leading zero
      `w1;${f.toUpperCase()}`,
      `w1;${f}**2`,
      `w1;${f},${f}`, // equal neighbours are one run
      `w1;${f}*2,${g},${g}*3`,
      `w1;${(2 ** 41).toString(36)}`, // past 41 bits
      `w1;${(packFrame(NEUTRAL_FRAME) + 127 + 127 * 256).toString(36)}`, // x and y 127: longer than a stick
      `w1;${(packFrame(NEUTRAL_FRAME) + 7 * 2 ** 38).toString(36)}`, // choose 6
      `w1;${f}\n`,
    ];
    for (const text of bad) expect(() => decodeLog(text), JSON.stringify(text)).toThrow(LogError);
  });

  it('refuses oversized logs: too many steps or too long a text', () => {
    const f = packFrame(RIGHT).toString(36);
    expect(decodeLog(`w1;${f}*${MAX_LOG_STEPS.toString(36)}`).steps).toBe(MAX_LOG_STEPS);
    expect(() => decodeLog(`w1;${f}*${(MAX_LOG_STEPS + 1).toString(36)}`)).toThrow(LogError);
    const g = packFrame(MARK).toString(36);
    expect(() => decodeLog(`w1;${f}*${MAX_LOG_STEPS.toString(36)},${g}`)).toThrow(LogError);
    expect(() => decodeLog(`w1;${'a'.repeat(MAX_LOG_CHARS)}`)).toThrow(LogError);
    const full = logOf([]);
    full.runs.push({ frame: packFrame(RIGHT), count: MAX_LOG_STEPS });
    full.steps = MAX_LOG_STEPS;
    expect(() => recordFrame(full, RIGHT)).toThrow(LogError);
  });

  it('refuses a log object that does not add up or holds what no frame packs to', () => {
    const log = logOf([RIGHT, MARK]);
    expect(() => checkLog(log)).not.toThrow();
    expect(() => checkLog({ ...log, steps: 3 })).toThrow(LogError);
    expect(() => checkLog({ runs: [{ frame: 1.5, count: 1 }], steps: 1 })).toThrow(LogError);
    expect(() => checkLog({ runs: [{ frame: packFrame(RIGHT), count: 0 }], steps: 0 })).toThrow(LogError);
    expect(() => checkLog(null as never)).toThrow(LogError);
  });
});
