// Tells the loading screen how the map's opening goes (docs/systems/site.md#the-loading-screen), from inside the
// game canvas: the models are in once none is under way for a few frames, and the map is ready once it has drawn a
// few more after them (the first frames compile the shaders). A map that never settles is let through after a while.
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { modelsLoading } from '../rendering/map/models';
import { loaded, loadReady, useLoad } from '../ui/loading/load-store';

/** Frames without a model under way before the models count as in. */
const SETTLED = 3;
/** Frames drawn after the models before the map counts as ready. */
const DRAWN = 4;
/** At most this long (s) behind the loading screen, whatever is still on its way. */
const MAX_WAIT = 20;

export function LoadWatch() {
  const state = useRef({ quiet: 0, drawn: 0, models: false, ready: false, waited: 0 });
  useFrame((_, dt) => {
    const s = state.current;
    if (s.ready) return;
    s.waited += dt;
    if (!s.models) {
      s.quiet = modelsLoading() === 0 ? s.quiet + 1 : 0;
      if (s.quiet >= SETTLED) {
        s.models = true;
        loaded('models');
      }
    } else s.drawn++;
    if (s.drawn >= DRAWN || s.waited > MAX_WAIT) {
      s.ready = true;
      if (!useLoad.getState().done.includes('models')) loaded('models');
      loaded('prepare');
      // Two more frames, so the first one the player sees is a whole one.
      requestAnimationFrame(() => requestAnimationFrame(loadReady));
    }
  });
  return null;
}
