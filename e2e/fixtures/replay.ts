// The Node side of the GameDriver's replay (docs/systems/testing.md#the-gamedriver): the run a browser played, from
// the same sample function the play screen calls (apps/client/src/game/sample.ts), replayed by `run` in Node, with
// the dev panel's cheats at their steps when it used any (apps/client/src/dev/cheats.ts). The game's content is
// JSON imported without attributes, so this module loads through tsx (`replayInNode` in driver.ts), not through
// Playwright's loader.
import { createWorld, decodeLog, hashWorld, run } from '@ww/game-core';
import { decodeCheats, playWithCheats } from '../../apps/client/src/dev/cheats';
import { decodeReplay, playReplay } from '../../apps/client/src/dev/replay/replay';
import { playSample } from '../../apps/client/src/game/sample';

/** The hash and steps of the log `text` (and the cheat script `cheats`) replayed on `?play=<sample>&seed=<seed>`. */
export function replay(
  sample: string,
  seed: string,
  text: string,
  cheats?: string,
  layout: 'fixed' | 'seeded' = 'fixed',
): { hash: string; steps: number } {
  const built = playSample(`?${new URLSearchParams({ play: sample, seed, layout })}`);
  if ('problems' in built) throw new Error(`no sample '${sample}': ${built.problems.join('; ')}`);
  const entries = cheats ? decodeCheats(cheats) : [];
  if (entries.length === 0) {
    const { world, hash } = run({ ...built.options, log: text });
    return { hash, steps: world.step };
  }
  const world = createWorld(built.options);
  playWithCheats(world, decodeLog(text), entries);
  return { hash: hashWorld(world), steps: world.step };
}

/** A saved replay file's text (apps/client/src/dev/replay/replay.ts) played in Node: its hash and steps. */
export function replayFile(text: string): { hash: string; steps: number } {
  return playReplay(decodeReplay(text));
}
