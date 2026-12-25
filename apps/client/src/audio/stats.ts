// The sound as the dev handle shows it (`window.__game.audio()`, docs/systems/testing.md#the-dev-handle): whether the
// page was touched and the context runs, the volumes, the music playing and the cues the game heard this session.
import { audioHeard } from './game';
import { currentVolumes } from './mixer';
import { musicNow } from './music';
import { audioState } from './synth';

export function audioStats() {
  return { ...audioState(), volumes: currentVolumes(), music: musicNow(), heard: audioHeard() };
}
