// The growl's hook (card M2.C3, docs/systems/hollow.md#guards): when a guard is roused (`hollow_roused`) a cue says who
// growls and where. The game's audio (audio/game.ts, M5.C1) listens here and plays the enemy's call; the last cue is
// kept for the dev handle and the e2e (`lastGrowl`). No three and no DOM.
import type { SimEvent } from '@ww/game-core';

export interface GrowlCue {
  /** The enemy's id (the event's `ref`): the audio picks its voice by the enemy's data, never by a name in code. */
  enemy: string;
  x: number;
  z: number;
  /** The simulation's step it was roused on. */
  step: number;
}

type Listener = (cue: GrowlCue) => void;

const listeners = new Set<Listener>();
let last: GrowlCue | null = null;
let count = 0;

/** Listens for the cues; returns the way to stop. */
export function listenGrowls(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The last cue given and how many since the session began (null and 0 before any). */
export function lastGrowl(): { cue: GrowlCue | null; count: number } {
  return { cue: last, count };
}

/** A new session starts with none heard. */
export function resetGrowls(): void {
  last = null;
  count = 0;
}

/** Cues a growl for each `hollow_roused` among a frame's events. */
export function cueGrowls(events: readonly SimEvent[]): void {
  for (const e of events) {
    if (e.type !== 'hollow_roused') continue;
    const cue: GrowlCue = { enemy: e.ref ?? '', x: e.x, z: e.z, step: e.step };
    last = cue;
    count++;
    for (const l of listeners) l(cue);
  }
}
