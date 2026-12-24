// The 60 Hz step (ADR 0002): one InputFrame in, the systems in one fixed order, events out. No clock: a
// step is 1/60 s by definition. A card adds its system as one line in `SYSTEMS`, in its place in the order
// (docs/architecture/technical-design.md#the-simulation); an empty slot keeps the order visible until then.
import { runAttacks } from './attack/system';
import { walkColossus } from './colossus/walk';
import { runDamage } from './damage';
import { runEncounter } from './encounter/director';
import { clearEvents } from './events';
import { runHollow } from './hollow/behave';
import { applyFrame, type InputFrame, sanitizeFrame } from './input';
import { moveBodies } from './move/system';
import { steerWayfarer } from './wayfarer/steer';
import { runWeapon } from './wayfarer/weapon';
import type { World } from './world';

/** A system reads the world and this step's sanitized frame, and changes the world. */
export type SystemFn = (world: World, frame: InputFrame) => void;

export interface System {
  readonly name: string;
  readonly run: SystemFn;
}

const empty: SystemFn = () => {};

/** The order of the step. Never reorder silently: it changes every run (raise RULES_VERSION). */
export const SYSTEMS: readonly System[] = [
  { name: 'input', run: (world, frame) => applyFrame(world.input, frame) },
  {
    name: 'wayfarer', // its intent: velocity, facing (M0.A3); the weapon on the Hollow (M1.A4); skills (M1.A5)
    run: (world, frame) => {
      steerWayfarer(world, frame);
      runWeapon(world, frame, world.weapon, world.hollow.table);
    },
  },
  { name: 'colossus', run: walkColossus }, // route, gait, footfalls (M0.A4); supports, structures (M1)
  { name: 'hollow', run: runHollow }, // the fallen leave, targets, behaviours, bites (M1.A4)
  { name: 'movement', run: moveBodies }, // bodies against the cells (M0.A3)
  { name: 'attacks', run: runAttacks }, // attacks: warn → strike → recover (M1.A1)
  { name: 'damage', run: runDamage }, // knockback (M1.A1); zones breaking (M1.A5)
  { name: 'pickups', run: empty }, // pickups, interaction, relics (M1, M2)
  { name: 'wake', run: empty }, // the Wake and distance (M2)
  { name: 'director', run: runEncounter }, // phases, groups and where they enter (M1.A4)
  { name: 'objective', run: empty }, // the objective and the map's end (M1)
];

/** Runs one step of 1/60 s. `world.events` afterwards holds what happened in it. */
export function step(world: World, frame: InputFrame): void {
  clearEvents(world.eventBuffer);
  const f = sanitizeFrame(frame);
  for (const system of SYSTEMS) system.run(world, f);
  world.step++;
}

/** Runs `count` steps with frames from `frames(stepIndex)` (tests, scripted players, replays). */
export function runSteps(world: World, count: number, frames: (step: number) => InputFrame): void {
  for (let i = 0; i < count; i++) step(world, frames(world.step));
}
