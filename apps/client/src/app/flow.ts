// The flow store: which screen is showing, the journey under way and how the last one ended. One line per screen; the
// game itself is a lazy chunk behind its own screen, `play` (game/Play.tsx). The round trip (card M1.C4): the title's
// Begin the journey → `play` → the map ends or the pause's Leave → `result` → Again (`play`) or the title.
import type { Zone } from '@ww/shared/schemas';
import { create } from 'zustand';

export type Screen = 'title' | 'settings' | 'gallery' | 'stage' | 'input' | 'play' | 'result';

/** How a journey ended: the map's own end (game-core's `MapSummary`), or the player left it from the pause. */
export type JourneyOutcome = 'completed' | 'fallen' | 'left';

/** What the result screen shows (game/result.ts writes it from the world; docs/game/10-journey.md#ending-a-journey). */
export interface JourneyResult {
  outcome: JourneyOutcome;
  /** What fell, for a fallen journey. */
  fell?: 'colossus' | 'wayfarer';
  /** The map's name (a text key), or null for a sample with no map of its own. */
  map: string | null;
  /** Whole seconds walked. */
  seconds: number;
  defeated: number;
  lifted: number;
  zonesBroken: number;
  vitality: number;
  maxVitality: number;
  /** The colossus's zones as it ended, in the data's order. */
  zones: { zone: Zone; broken: boolean }[];
}

interface FlowState {
  screen: Screen;
  /** Journeys begun this visit: each takes its own seed (`journeySeed`). 0 before the first. */
  journeys: number;
  /** The last journey's end, shown by `result`. */
  result: JourneyResult | null;
  go(screen: Screen): void;
  /** Begin the journey (the title) or Again (the result): a fresh session on the next seed. */
  begin(): void;
  /** The journey has ended: the result screen shows it. */
  finish(result: JourneyResult): void;
}

/**
 * The seed of the `n`th journey begun this visit, or none (the sample's own) before the first: the development links
 * (`/?play`) keep their fixed seeds, and Again does not walk the same Hollow twice.
 */
export function journeySeed(n: number): string | undefined {
  return n > 0 ? `journey/${n}` : undefined;
}

/**
 * Development: `/?gallery` opens the interface kit, `/?stage` the game canvas's material showcase, `/?input`
 * the input pad, `/?play=<sample>` a session on a sample map (game/sample.ts; `/?play` alone: the causeway), `/?replay=<url>`
 * a saved replay played back (dev/replay/).
 */
export function initialScreen(search: string, dev: boolean): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('stage')) return 'stage';
  if (dev && params.has('input')) return 'input';
  if (dev && (params.has('play') || params.has('replay'))) return 'play';
  return 'title';
}

export const useFlow = create<FlowState>((set) => ({
  screen: initialScreen(globalThis.location?.search ?? '', import.meta.env.DEV),
  journeys: 0,
  result: null,
  go: (screen) => set({ screen }),
  begin: () => set((s) => ({ screen: 'play', journeys: s.journeys + 1, result: null })),
  finish: (result) => set({ screen: 'result', result }),
}));
