// The flow store: which screen is showing. One line per screen; the game itself arrives as a lazy
// chunk behind its own screen (card M0.C3).
import { create } from 'zustand';

export type Screen = 'title' | 'settings' | 'gallery' | 'stage';

interface FlowState {
  screen: Screen;
  go(screen: Screen): void;
}

/** Development: `/?gallery` opens the interface kit, `/?stage` the game canvas's material showcase. */
export function initialScreen(search: string, dev: boolean): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('stage')) return 'stage';
  return 'title';
}

export const useFlow = create<FlowState>((set) => ({
  screen: initialScreen(globalThis.location?.search ?? '', import.meta.env.DEV),
  go: (screen) => set({ screen }),
}));
