// The flow store: which screen is showing. One line per screen; the game itself is a lazy chunk behind its
// own screen, `play` (game/Play.tsx).
import { create } from 'zustand';

export type Screen = 'title' | 'settings' | 'gallery' | 'stage' | 'input' | 'play';

interface FlowState {
  screen: Screen;
  go(screen: Screen): void;
}

/**
 * Development: `/?gallery` opens the interface kit, `/?stage` the game canvas's material showcase, `/?input`
 * the input pad, `/?play=<sample>` a session on a sample map (game/sample.ts; `/?play` alone: the causeway).
 */
export function initialScreen(search: string, dev: boolean): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('stage')) return 'stage';
  if (dev && params.has('input')) return 'input';
  if (dev && params.has('play')) return 'play';
  return 'title';
}

export const useFlow = create<FlowState>((set) => ({
  screen: initialScreen(globalThis.location?.search ?? '', import.meta.env.DEV),
  go: (screen) => set({ screen }),
}));
