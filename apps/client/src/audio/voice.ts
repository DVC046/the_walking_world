// A cue placed in the mix (docs/systems/audio.md#in-the-game): its loudness and pan in front of its bus, moved while it
// sounds (a loop follows the colossus) and stopped. Silent, and nothing made, before the first touch.
import type { SoundCue } from '@ww/shared/schemas';
import { type Bus, bus } from './mixer';
import type { Placed } from './place';
import { playCue } from './synth';

export interface Voice {
  /** False when nothing could sound (before the first touch): a loop asks again. */
  readonly live: boolean;
  place(at: Placed): void;
  stop(): void;
}

const quiet: Voice = { live: false, place: () => {}, stop: () => {} };

/** A loudness or pan change glides over this long (s), so a moving loop never clicks. */
const GLIDE = 0.08;

export function cueAt(cue: SoundCue, name: Bus, at: Placed): Voice {
  const out = bus(name);
  if (!out) return quiet;
  const ctx = out.context;
  const gain = ctx.createGain();
  gain.gain.value = at.gain;
  const pan = ctx.createStereoPanner();
  pan.pan.value = at.pan;
  pan.connect(gain);
  gain.connect(out);
  const playing = playCue(cue, { dest: pan });
  if (!cue.loop) {
    // A one-shot lets go of its nodes once silent.
    const after = Math.max(playing.ends - ctx.currentTime, 0) + 0.2;
    setTimeout(() => gain.disconnect(), after * 1000);
  }
  let last = at;
  return {
    live: true,
    place: (p) => {
      // Moved only when it is heard to move: a loop is placed every frame.
      if (Math.abs(p.gain - last.gain) < 0.005 && Math.abs(p.pan - last.pan) < 0.005) return;
      last = p;
      gain.gain.setTargetAtTime(p.gain, ctx.currentTime, GLIDE);
      pan.pan.setTargetAtTime(p.pan, ctx.currentTime, GLIDE);
    },
    stop: () => {
      playing.stop();
      setTimeout(() => gain.disconnect(), 500);
    },
  };
}
