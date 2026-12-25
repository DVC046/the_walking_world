// The roar's hook and what the boss drew (card M3.C2, docs/systems/boss-screen.md): when a boss enters a phase
// (`boss_roared`) a cue says who roars, where and into which phase. The game's audio (audio/game.ts, M5.C1) listens
// here and plays the roar; the last cue is kept for the dev handle and the e2e (`bossStats`), with what the boss actor
// and the gate drew in the last frame. No three and no DOM.
import { defOf, type SimEvent, type World } from '@ww/game-core';

export interface RoarCue {
  /** The enemy's id: the audio picks its voice by the enemy's data, never by a name in code. */
  enemy: string;
  /** The phase it roars into (an index into its phases). */
  phase: number;
  x: number;
  z: number;
  step: number;
}

/** What the boss actor and the gate drew in the last frame (the e2e reads it through `window.__game.boss()`). */
export interface BossDrawn {
  /** A boss's model on the field and shown; its clip's name ('' at rest), how far under the ash (0 to 1). */
  shown: boolean;
  clip: string;
  sink: number;
  /** Its weak points' lights now. */
  weak: number[];
  /** The gate: placed, its slabs' opacity, how far open (0 to 1). */
  gate: { placed: boolean; slabs: number; open: number };
}

type Listener = (cue: RoarCue) => void;

const listeners = new Set<Listener>();
let last: RoarCue | null = null;
let count = 0;
const drawn: BossDrawn = {
  shown: false,
  clip: '',
  sink: 0,
  weak: [],
  gate: { placed: false, slabs: 1, open: 0 },
};

/** Listens for the cues; returns the way to stop. */
export function listenRoars(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A new session starts with none heard and nothing drawn. */
export function resetRoars(): void {
  last = null;
  count = 0;
  drawn.shown = false;
  drawn.clip = '';
  drawn.sink = 0;
  drawn.weak.length = 0;
  drawn.gate.placed = false;
  drawn.gate.slabs = 1;
  drawn.gate.open = 0;
}

/** Cues a roar for each `boss_roared` among a frame's events (its body still in its slot as the event is seen). */
export function cueRoars(world: World, events: readonly SimEvent[]): void {
  for (const e of events) {
    if (e.type !== 'boss_roared' || e.subject === undefined || e.subject < 0) continue;
    const t = world.hollow.table;
    const enemy = t.used[e.subject] === 1 ? defOf(t, e.subject).id : '';
    const cue: RoarCue = { enemy, phase: e.amount ?? -1, x: e.x, z: e.z, step: e.step };
    last = cue;
    count++;
    for (const l of listeners) l(cue);
  }
}

/** What the actor writes each frame. */
export function bossDrawn(): BossDrawn {
  return drawn;
}

/** The dev handle's view: the last roar, how many this session, and what was drawn. */
export function bossStats(): { roar: RoarCue | null; roars: number } & BossDrawn {
  return { roar: last, roars: count, ...drawn, weak: [...drawn.weak], gate: { ...drawn.gate } };
}
