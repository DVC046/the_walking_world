// The music of a map as it is played (docs/systems/audio.md#in-the-game): which piece by the encounter's phase, how
// thin by the Wayfarer's band, how high it has risen, and when the colossus's strike motif sounds. Pure: it reads the
// simulation's events by their types and kinds (never a content id) and game.ts plays what it says.
import type { SimEvent } from '@ww/game-core';
import type { MusicMood } from './plan';

/** The pieces a map plays. */
export type PlayMoment = 'exploration' | 'combat' | 'boss';

/** The Mark is answered when a support fires within this many steps of it: the motif sounds with the strike. */
export const MARK_ANSWER = 300;

/** The phases' kinds that fight (journey.md#encounters): the combat piece, each one met raising the next by one. */
const FIGHTING = new Set(['wave', 'elite', 'objective']);

export class Score {
  moment: PlayMoment = 'exploration';
  /** The theme's thinness by the Wayfarer's band (game/wake/music.ts). */
  thin = 0;
  /** 0, 1, 2: how many fighting phases came before this one. */
  rise = 0;
  private fights = 0;
  private markedAt = Number.NEGATIVE_INFINITY;

  mood(): MusicMood {
    return { thin: this.thin, rise: this.rise };
  }

  /** Reads one event; true when the colossus's strike motif should sound with it. */
  read(e: SimEvent): boolean {
    switch (e.type) {
      case 'phase':
        if (e.ref === 'boss') this.moment = 'boss';
        else if (e.ref !== undefined && FIGHTING.has(e.ref)) {
          this.moment = 'combat';
          this.rise = Math.min(this.fights, 2);
          this.fights++;
        } else {
          this.moment = 'exploration';
          this.rise = 0;
        }
        return false;
      case 'objective':
        // The boss's fall: the fight is over, the walk goes on.
        if (e.ref === 'boss') {
          this.moment = 'exploration';
          this.rise = 0;
          return true;
        }
        return false;
      case 'mark_placed':
        this.markedAt = e.step;
        return false;
      case 'support_fired':
        if (e.step - this.markedAt <= MARK_ANSWER) {
          this.markedAt = Number.NEGATIVE_INFINITY;
          return true;
        }
        return false;
      case 'map_ended':
        return e.ref === 'completed';
      default:
        return false;
    }
  }
}
