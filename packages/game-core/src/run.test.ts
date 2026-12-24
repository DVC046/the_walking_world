// `run` replays a log (card M0.A5): a log recorded while playing step by step replays to the same hash, and the
// golden runs in `golden/*.json` (the sample causeway, a seed, a log) replay to their pinned hashes. When a golden
// hash changes on purpose (RULES_VERSION raised, or the content or modules changed), replace the file with the
// record the failure prints (docs/systems/simulation.md#golden-runs). Not on purpose: a bug.
import { describe, expect, it } from 'vitest';
import { testOptions } from './fixtures';
import careless from './golden/causeway_careless.json';
import follow from './golden/causeway_follow.json';
import guardian from './golden/causeway_guardian.json';
import wander from './golden/causeway_wander.json';
import { type GoldenRun, recordRun, sampleOptions } from './golden/sample';
import { hashWorld } from './hash';
import { NEUTRAL_FRAME } from './input';
import { createLog, encodeLog, LogError, logOf, recordFrame } from './log';
import { run } from './run';
import { createWorld, RULES_VERSION } from './world';

/**
 * `PIN_GOLDEN=1` (run from the package) records every golden run again with its player and writes its file. The
 * package has no Node types: what the test needs is typed here.
 */
const PIN =
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.PIN_GOLDEN === '1';
const NODE_FS = 'node:fs';
type NodeFs = { writeFileSync(path: string, text: string): void };

const GOLDEN: Record<string, GoldenRun> = {
  causeway_careless: careless as GoldenRun,
  causeway_follow: follow as GoldenRun,
  causeway_guardian: guardian as GoldenRun,
  causeway_wander: wander as GoldenRun,
};

describe('run', () => {
  it('replays a log recorded step by step to the same hash and state', () => {
    for (const file of Object.values(GOLDEN)) {
      const recorded = recordRun(file.about, file.player, file.seed, file.start, 1200, file.encounter);
      const replayed = run({ ...sampleOptions(file.seed, file.start, file.encounter), log: recorded.log });
      expect(replayed.hash).toBe(recorded.hash);
      expect(replayed.world.step).toBe(recorded.steps);
      expect(hashWorld(replayed.world)).toBe(replayed.hash);
    }
  });

  it('takes a log or its text alike, and an empty log is the world at step 0', () => {
    const log = logOf([{ ...NEUTRAL_FRAME, y: 127 }, NEUTRAL_FRAME, NEUTRAL_FRAME]);
    const a = run({ ...testOptions(), log });
    const b = run({ ...testOptions(), log: encodeLog(log) });
    expect(a.hash).toBe(b.hash);
    expect(a.world.step).toBe(3);
    expect(run({ ...testOptions(), log: createLog() }).hash).toBe(hashWorld(createWorld(testOptions())));
  });

  it('refuses a bad log before it runs a step', () => {
    expect(() => run({ ...testOptions(), log: 'w1;zzzzzzzzzz' })).toThrow(LogError);
    const log = createLog();
    recordFrame(log, NEUTRAL_FRAME);
    log.steps = 5;
    expect(() => run({ ...testOptions(), log })).toThrow(LogError);
  });

  describe.each(Object.entries(GOLDEN))('the golden run %s', (name, file) => {
    it('replays to its pinned hash', async () => {
      const result = run({ ...sampleOptions(file.seed, file.start, file.encounter), log: file.log });
      const pinned =
        file.rulesVersion === RULES_VERSION &&
        result.hash === file.hash &&
        result.world.step === file.steps &&
        result.world.ended === file.ended;
      if (pinned && !PIN) return;
      if (PIN) {
        const fresh = recordRun(file.about, file.player, file.seed, file.start, file.limit, file.encounter);
        const { writeFileSync } = (await import(NODE_FS)) as NodeFs;
        writeFileSync(`src/golden/${name}.json`, `${JSON.stringify(fresh, null, 2)}\n`);
        return;
      }
      expect.fail(
        `golden/${name}.json replays to rules ${RULES_VERSION}, hash ${result.hash}, ${result.world.step} steps, ` +
          `ended ${result.world.ended}; it pins rules ${file.rulesVersion}, hash ${file.hash}, ${file.steps} steps, ` +
          `ended ${file.ended}. On purpose: re-pin (docs/systems/simulation.md#golden-runs). Not: a bug.`,
      );
    });
  });

  it('pins runs to the end of the map: the guardian crosses whole, the careless player loses the legs', () => {
    for (const name of ['causeway_follow', 'causeway_guardian', 'causeway_careless'])
      expect(GOLDEN[name]?.ended).toBe(true);
  });
});
