// How far a map's opening has come (docs/systems/site.md#the-loading-screen): the loading screen reads it, the play
// screen writes it as each part arrives. Each opening of the play screen (the flow's `play`) is a new load with its
// own number, so a part of an older map is never counted for the new one. The steps in order, each with its share
// of the bar: the game's chunk (three.js with it), the map laid out, the models fetched, the first frames drawn (the
// shaders compile on them).
import { create } from 'zustand';
import { useFlow } from '../../app/flow';

export const LOAD_STEPS = ['game', 'map', 'models', 'prepare'] as const;
export type LoadStep = (typeof LOAD_STEPS)[number];

const SHARE: Record<LoadStep, number> = { game: 0.35, map: 0.1, models: 0.25, prepare: 0.3 };

interface LoadState {
  /** The load these steps belong to: one per opening of the play screen. */
  load: number;
  done: readonly LoadStep[];
  /** The map's name (a text key), once the play screen knows it. */
  title: string | null;
  /** Its first frames are drawn: the loading screen leaves. */
  ready: boolean;
}

export const useLoad = create<LoadState>(() => ({ load: 0, done: [], title: null, ready: false }));

/** A new map opens: its load starts afresh. */
export function beginLoad(): void {
  useLoad.setState((s) => ({ load: s.load + 1, done: [], title: null, ready: false }));
}

/** A part of the map under way has arrived. */
export function loaded(step: LoadStep): void {
  const s = useLoad.getState();
  if (!s.done.includes(step)) useLoad.setState({ done: [...s.done, step] });
}

/** The play screen names its map. */
export function loadTitle(title: string | null): void {
  useLoad.setState({ title });
}

/** The map draws: the loading screen may go. */
export function loadReady(): void {
  useLoad.setState({ ready: true, done: [...LOAD_STEPS] });
}

/** The bar's fill, 0 to 1, for the steps done. */
export const progressOf = (done: readonly LoadStep[]): number =>
  Math.min(
    1,
    done.reduce((sum, s) => sum + SHARE[s], 0),
  );

/** The step under way: the first not done, or null when all are. */
export const stepOf = (done: readonly LoadStep[]): LoadStep | null =>
  LOAD_STEPS.find((s) => !done.includes(s)) ?? null;

/** Every entry to the play screen begins a load (a development link that opens on it too). */
export function followFlow(): () => void {
  if (useFlow.getState().screen === 'play') beginLoad();
  return useFlow.subscribe((s, before) => {
    if (s.screen === 'play' && before.screen !== 'play') beginLoad();
  });
}
