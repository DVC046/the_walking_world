// The flow store: which screen is showing, the journey under way and how the last one ended. One line per screen; the
// game itself is a lazy chunk behind its own screen, `play` (game/Play.tsx). The round trip (cards M1.C4, M3.C1): the
// title → the journey hub, `journeys` (card M4.D2: an expedition, a quick journey for a map reached, Continue a saved
// one) → `play` (the journey's first map) → a map completed with more to come → `rest` (the safe
// transition) → Continue → `play` (the next map) …; the last map, a fall or the pause's Leave → `result` → Again (a new
// journey) or the title. The rest and the title open the `sanctuary` (card M4.C2), which goes back where it came
// from (to the rest while one is held). The title opens the Living Archive, `archive` (card M4.C3). The story's beats
// (card M4.C4): the first journey ever begun (the title's Begin, straight to the expedition) opens on the `awakening`
// before its first map; an expedition completed plays its `ending` before the result. A memory a map triggers (card
// M4.C5: one a site gave that the Archive did not hold, the host's answer) plays as the `memory` before the rest or the
// result that follows the map. The journey's state is game-core's (`JourneyState`, docs/systems/expedition.md):
// the game chunk starts it and moves it on, this store only holds it (types only here: the title's chunk stays light).
import type { JourneyState } from '@ww/game-core';
import type { Zone } from '@ww/shared/schemas';
import { create } from 'zustand';
import { isNative } from '../platform/platform';

export type Screen =
  | 'site'
  | 'title'
  | 'journeys'
  | 'awakening'
  | 'settings'
  | 'gallery'
  | 'stage'
  | 'input'
  | 'play'
  | 'rest'
  | 'sanctuary'
  | 'archive'
  | 'ending'
  | 'memory'
  | 'result';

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

/** One map of the journey as a stone on the rest's path: played, the one to come, or further on. */
export type Stone = 'done' | 'next' | 'ahead';

/** The journey's maps as stones (the rest's, the hub's saved journey), `next` the index of the map to come. */
export function stonesOf(maps: number, next: number): Stone[] {
  return Array.from({ length: maps }, (_, i) => (i < next ? 'done' : i === next ? 'next' : 'ahead'));
}

/** What the rest between two maps shows (ui/screens/Rest.tsx; game/journey.ts writes it). */
export interface RestView {
  /** The map just completed (a text key) and what it counted. */
  map: string;
  seconds: number;
  defeated: number;
  /** Sites found on it. */
  found: number;
  /** What it gathered, by resource: its name (a text key), an icon of the kit, how many. */
  materials: { id: string; name: string; icon: string; count: number }[];
  /** The colossus's vitality at the next map's start (the rest's recovery in), of its whole. */
  vitality: number;
  maxVitality: number;
  /** The next map's name (a text key). */
  next: string;
  /** The next map's sky (rendering/materials/sky.ts), the light the colossus rests in. */
  sky: string;
  /** The journey's maps in order. */
  stones: Stone[];
  /** The result should the journey be left here. */
  left: JourneyResult;
}

interface FlowState {
  screen: Screen;
  /** Journeys begun this visit: each takes its own seed (`journeySeed`). 0 before the first. */
  journeys: number;
  /** The journey chosen in the hub (its id), played again by Again; null: the default (game/journey.ts). */
  chosen: string | null;
  /**
   * The journey under way, between its maps (null: none, or a development sample on `play`). The play screen starts
   * one when `play` opens without it and `journeyed` holds.
   */
  journey: JourneyState | null;
  /** `play` plays a journey (the title's, Again, Continue); false: the development link's sample (`/?play`). */
  journeyed: boolean;
  /** The rest's view while `rest` shows. */
  rest: RestView | null;
  /** The last journey's end, shown by `result`. */
  result: JourneyResult | null;
  /** The memories the maps played triggered, not yet shown (the host's answer, app/resume.ts): the first plays on `memory`. */
  memories: readonly string[];
  /** Where the memory goes once the last one has played: the rest or the result it came before. */
  afterMemory: Screen;
  /** Whether the awakening has played on this device (the profile's `awakening`, set by main.tsx): else Begin opens on it. */
  awakened: boolean;
  go(screen: Screen): void;
  /**
   * A fresh journey on the next seed: `journey` (an id) from the hub; none: the one chosen last (Again, the result), or
   * the default (the title's first Begin).
   */
  begin(journey?: string): void;
  /** The awakening has played or was skipped: the journey begun before it starts its first map. */
  awake(): void;
  /** The journey as it stands at a map's start (the play screen started it or moved it on). */
  hold(journey: JourneyState): void;
  /** A map completed with more to come: the rest between maps. */
  toRest(journey: JourneyState, view: RestView): void;
  /** Continue from the rest: the journey's next map. */
  carryOn(): void;
  /** The journey has ended: the result screen shows it, after the ending (`ending`: an expedition completed). */
  finish(result: JourneyResult, ending?: boolean): void;
  /** Memories a map triggered (card M4.C5): each plays once, before the rest or result that follows it (at once if showing). */
  remember(memories: readonly string[]): void;
  /** The memory showing has ended (played or skipped): the next one, or where it came before. */
  remembered(): void;
  /** An upgrade bought at the sanctuary between maps: the journey under way carries it to its next map. */
  carryUpgrade(upgrade: string): void;
}

/**
 * The seed of the `n`th journey begun this visit, or none (the sample's own) before the first: the development links
 * (`/?play`) keep their fixed seeds, and Again does not walk the same Hollow twice.
 */
export function journeySeed(n: number): string | undefined {
  return n > 0 ? `journey/${n}` : undefined;
}

/** Where the page was opened: its path, and whether it is the game's own app (a native shell, an installed web app). */
export interface Place {
  path: string;
  app: boolean;
}

/** The game's own address: the website is at `/` (docs/systems/site.md#the-route). */
export const GAME_PATH = '/play/';
const IN_GAME: Place = { path: GAME_PATH, app: false };

/** The website's address on the web: `/` (or its index.html), outside the game's own app. */
export const isSitePath = (place: Place) => !place.app && /^\/(index\.html)?$/.test(place.path);

/** This page's place: an installed web app opens in a window of its own (`display-mode: standalone`). */
export function placeOf(where: { pathname: string } | undefined, native: boolean): Place {
  const standalone = globalThis.matchMedia?.('(display-mode: standalone)').matches ?? false;
  return { path: where?.pathname ?? GAME_PATH, app: native || standalone };
}

/**
 * The web opens on the website at `/` (docs/systems/site.md); `/play/`, a native shell and an installed app open
 * the game's title. Development: `/?gallery` opens the interface kit, `/?stage` the game canvas's material showcase, `/?input`
 * the input pad, `/?play=<sample>` a session on a sample map (game/sample.ts; `/?play` alone: the causeway), `/?replay=<url>`
 * a saved replay played back (dev/replay/).
 */
export function initialScreen(search: string, dev: boolean, place: Place = IN_GAME): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('stage')) return 'stage';
  if (dev && params.has('input')) return 'input';
  if (dev && (params.has('play') || params.has('replay'))) return 'play';
  return isSitePath(place) ? 'site' : 'title';
}

/** What follows a map's end (the rest, the result) waits behind the memories it triggered: the memory shows first. */
const AFTER_MAP: readonly Screen[] = ['rest', 'result'];

/** The screen to show for `screen` with `memories` waiting: the memory before the rest or the result. */
function through(
  screen: Screen,
  memories: readonly string[],
): Pick<FlowState, 'screen'> & Partial<FlowState> {
  return memories.length > 0 && AFTER_MAP.includes(screen)
    ? { screen: 'memory', afterMemory: screen }
    : { screen };
}

export const useFlow = create<FlowState>((set) => ({
  screen: initialScreen(
    globalThis.location?.search ?? '',
    import.meta.env.DEV,
    placeOf(globalThis.location, isNative),
  ),
  journeys: 0,
  chosen: null,
  journey: null,
  journeyed: false,
  rest: null,
  result: null,
  memories: [],
  afterMemory: 'title',
  awakened: true,
  go: (screen) => set((s) => through(screen, s.memories)),
  begin: (journey) =>
    set((s) => ({
      screen: s.awakened ? 'play' : 'awakening',
      journeys: s.journeys + 1,
      chosen: journey ?? s.chosen,
      journey: null,
      journeyed: true,
      rest: null,
      result: null,
      memories: [],
    })),
  awake: () => set({ screen: 'play', awakened: true }),
  hold: (journey) => set({ journey }),
  toRest: (journey, rest) => set((s) => ({ ...through('rest', s.memories), journey, rest })),
  carryOn: () => set({ screen: 'play', rest: null, journeyed: true }),
  finish: (result, ending = false) =>
    set((s) => ({
      ...(ending ? { screen: 'ending' as const } : through('result', s.memories)),
      result,
      journey: null,
      rest: null,
    })),
  remember: (memories) =>
    set((s) => {
      const queued = [...s.memories, ...memories.filter((m) => !s.memories.includes(m))];
      return { memories: queued, ...(s.screen === 'memory' ? {} : through(s.screen, queued)) };
    }),
  remembered: () =>
    set((s) => {
      const rest = s.memories.slice(1);
      return rest.length > 0 ? { memories: rest } : { memories: rest, screen: s.afterMemory };
    }),
  carryUpgrade: (upgrade) =>
    set((s) =>
      s.journey && !s.journey.carry.upgrades.includes(upgrade)
        ? {
            journey: {
              ...s.journey,
              carry: { ...s.journey.carry, upgrades: [...s.journey.carry.upgrades, upgrade] },
            },
          }
        : {},
    ),
}));
