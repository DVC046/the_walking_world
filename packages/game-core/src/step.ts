// The 60 Hz step (ADR 0002): one InputFrame in, the systems in one fixed order, events out. No clock: a
// step is 1/60 s by definition. A card adds its system as one line in `SYSTEMS`, in its place in the order
// (docs/architecture/technical-design.md#the-simulation); an empty slot keeps the order visible until then.
import { runAttacks } from './attack/system';
import { runResonator, takeChoice } from './boons/offer';
import { runColossusCombat } from './colossus/combat/system';
import { runStructures } from './colossus/structures/run';
import { runWake } from './colossus/wake';
import { walkColossus } from './colossus/walk';
import { runDamage } from './damage';
import { runEncounter } from './encounter/director';
import { clearEvents } from './events';
import { runHollow } from './hollow/behave';
import { applyFrame, type InputFrame, sanitizeFrame } from './input';
import { runLessons } from './lessons/system';
import { moveBodies } from './move/system';
import { runObjective } from './objective/system';
import { runPickups } from './pickups/system';
import { runProjectiles } from './projectiles/system';
import { runSites } from './sites/system';
import { runRecall } from './wayfarer/recall';
import { runSkills } from './wayfarer/skills/run';
import type { SkillsState } from './wayfarer/skills/state';
import type { SkillTargets } from './wayfarer/skills/targets';
import { steerWayfarer } from './wayfarer/steer';
import { runWeapon } from './wayfarer/weapon';
import type { World } from './world';

/** A system reads the world and this step's sanitized frame, and changes the world. */
export type SystemFn = (world: World, frame: InputFrame) => void;

export interface System {
  readonly name: string;
  readonly run: SystemFn;
}

/**
 * The `wayfarer` system: its intent (velocity, facing), the weapon on the Hollow, then the skills on them. Tests may
 * hand the skills another state and other targets. Returns the bodies Arc Burst struck this step.
 */
export function runWayfarer(
  world: World,
  frame: InputFrame,
  skills: SkillsState = world.skills,
  targets: SkillTargets = world.hollow.table,
): number[] {
  steerWayfarer(world, frame);
  runWeapon(world, frame, world.weapon, world.hollow.table);
  return runSkills(world, frame, skills, targets);
}

/** The `colossus` system: its walk and footfalls, then its body and supports, then its structures. */
export function runColossus(world: World): void {
  walkColossus(world);
  runColossusCombat(world);
  runStructures(world);
}

/** The order of the step. Never reorder silently: it changes every run (raise RULES_VERSION). */
export const SYSTEMS: readonly System[] = [
  { name: 'input', run: (world, frame) => applyFrame(world.input, frame) },
  {
    name: 'wayfarer', // its intent (M0.A3), the weapon (M1.A4), the skills (M1.A5)
    run: (world, frame) => {
      runWayfarer(world, frame);
    },
  },
  { name: 'colossus', run: runColossus }, // route, gait (M0.A4); footfalls, body, supports (M1.A5); structures (M4.A3)
  { name: 'hollow', run: runHollow }, // the fallen leave, targets, behaviours, bites (M1.A4)
  { name: 'movement', run: moveBodies }, // bodies against the cells (M0.A3)
  { name: 'projectiles', run: runProjectiles }, // spits follow their owner, fly, are stopped or land (M3.A2)
  { name: 'attacks', run: runAttacks }, // attacks: warn → strike → recover (M1.A1)
  { name: 'damage', run: runDamage }, // knockback (M1.A1)
  { name: 'recall', run: runRecall }, // the hold, a hit restarting it, the pull beside the colossus (M2.A4)
  {
    name: 'pickups', // the sites (M2.A2), then drops, pickups and relics (M2.A3)
    run: (world) => {
      runSites(world);
      runPickups(world);
    },
  },
  { name: 'wake', run: runWake }, // the band, leaving and entering the Wake, its regeneration (M2.A1)
  { name: 'director', run: runEncounter }, // phases, groups and where they enter (M1.A4)
  { name: 'objective', run: runObjective }, // the summary, the fall and the lift, the map's end (M1.A6)
  { name: 'resonator', run: runResonator }, // fragments fill the bar; a full bar or a shrine opens a boon offer (M4.A1)
  { name: 'lessons', run: runLessons }, // the first journey's lessons: read the step, write only their own (M5.A1)
];

/**
 * Runs one step of 1/60 s. `world.events` afterwards holds what happened in it. While a boon offer stands the game is
 * paused on it: the frame updates the buttons held and may take a card (boons/offer.ts), nothing else runs and the step
 * count stands still, so a paused frame moves no timer.
 */
export function step(world: World, frame: InputFrame): void {
  clearEvents(world.eventBuffer);
  const f = sanitizeFrame(frame);
  if (world.resonator.offer) {
    applyFrame(world.input, f);
    takeChoice(world, f);
    return;
  }
  for (const system of SYSTEMS) system.run(world, f);
  world.step++;
}

/** Runs `count` steps with frames from `frames(stepIndex)` (tests, scripted players, replays). */
export function runSteps(world: World, count: number, frames: (step: number) => InputFrame): void {
  for (let i = 0; i < count; i++) step(world, frames(world.step));
}
