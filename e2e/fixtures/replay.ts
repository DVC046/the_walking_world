// The Node side of the GameDriver's replay (docs/systems/testing.md#the-gamedriver): the run a browser played, from
// the same sample function the play screen calls (apps/client/src/game/sample.ts), replayed by `run` in Node. The
// game's content is JSON imported without attributes, so this module loads through tsx (`replayInNode` in
// driver.ts), not through Playwright's loader.
import { run } from '@ww/game-core';
import { playSample } from '../../apps/client/src/game/sample';

/** The hash and steps of the log `text` replayed on `?play=<sample>&seed=<seed>`. */
export function replay(sample: string, seed: string, text: string): { hash: string; steps: number } {
  const built = playSample(`?${new URLSearchParams({ play: sample, seed })}`);
  if ('problems' in built) throw new Error(`no sample '${sample}': ${built.problems.join('; ')}`);
  const { world, hash } = run({ ...built.options, log: text });
  return { hash, steps: world.step };
}
