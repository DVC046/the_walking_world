// The interface's sounds (docs/systems/audio.md#in-the-game): the client's moments that call a cue (CLIENT_MOMENTS,
// plan.ts) beside the simulation's events. A kit button's press is a `tap`, or a `back` when its icon is the back arrow
// (`data-icon`, ui/kit/kit.tsx); a page that is about sound marks itself `data-quiet` and its buttons say nothing.
import { SOUNDS } from '@ww/game-data';
import { busOf } from './mixer';
import { type CLIENT_MOMENTS, cuesFor } from './plan';
import { cueAt } from './voice';

const CENTRE = { gain: 1, pan: 0 };

/** Plays the cues a client moment calls, from the middle of the screen. */
export function playMoment(moment: (typeof CLIENT_MOMENTS)[number]): void {
  for (const cue of cuesFor(SOUNDS, moment, undefined)) cueAt(cue, busOf(cue.group), CENTRE);
}

let armed = false;

/** Listens for the kit's buttons, once for the page. */
export function armMenuSounds(): void {
  if (armed || typeof document === 'undefined') return;
  armed = true;
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const button = target?.closest('button.ww-button, button.ww-icon-button');
      if (!(button instanceof HTMLButtonElement) || button.disabled || button.closest('[data-quiet]')) return;
      playMoment(button.dataset.icon === 'back' ? 'back' : 'tap');
    },
    true,
  );
}
