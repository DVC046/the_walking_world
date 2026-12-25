// The objective system (docs/systems/journey.md#the-end-of-a-map), last in the step: it counts what the map's summary
// holds, lifts a fallen Wayfarer with the colossus's core energy and its Resonance Pulse's wave
// (docs/game/03-wayfarer.md#falling) and ends the map: completed when the colossus has reached its route's end with the
// Wayfarer standing in the Wake (and the script's boss fallen), fallen when the colossus has no vitality left or the
// Wayfarer falls with no energy to be lifted. Ending sets `world.ended`, writes the summary and emits `map_ended` (`ref`
// the outcome) once.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { chargeLift } from '../colossus/supports/pulse';
import { wakeBand } from '../colossus/wake';
import { bossBeaten } from '../encounter/director';
import { fragmentsTaken, keptTaken } from '../pickups/state';
import { landingSpot } from '../wayfarer/recall';
import { emit, type World } from '../world';
import { type MapFall, sortedCounts } from './state';

/** A fallen Wayfarer is lifted this many steps after the fall: the core flares at once, the lift lands after 3 s. */
export const LIFT_STEPS = 3 * STEPS_PER_SECOND;
/** The share of its health a lifted Wayfarer stands up with. */
export const LIFT_HEALTH = 0.5;

function endMap(world: World, fell?: MapFall): void {
  const o = world.objective;
  const c = world.colossus;
  world.ended = true;
  o.liftAt = -1;
  o.summary = {
    outcome: fell === undefined ? 'completed' : 'fallen',
    ...(fell === undefined ? {} : { fell }),
    steps: world.step,
    defeated: o.defeated,
    lifted: o.lifted,
    zonesBroken: o.zonesBroken,
    vitality: Math.max(0, Math.round(c.vitality)),
    fragments: fragmentsTaken(world.pickups),
    materials: keptTaken(world.pickups),
    defeatedKinds: sortedCounts(o.kinds),
    found: [...world.sites.found],
    memories: [...world.sites.memories],
  };
  emit(world, 'map_ended', c.x, c.z, { ref: o.summary.outcome });
}

/**
 * The pulse's wave lifts the Wayfarer and sets it down beside the colossus (the recall's free place, `landingSpot`; its
 * centre, on its back, when none is free), with `LIFT_HEALTH` of its health and a fresh mercy, facing its way.
 */
function lift(world: World): void {
  const o = world.objective;
  const w = world.wayfarer;
  const c = world.colossus;
  const spot = landingSpot(world) ?? { x: c.x, z: c.z };
  w.x = spot.x;
  w.z = spot.z;
  w.facing = c.heading;
  w.vx = 0;
  w.vz = 0;
  w.kx = 0;
  w.kz = 0;
  w.knockSteps = 0;
  w.health = Math.max(1, Math.ceil(w.maxHealth * LIFT_HEALTH));
  w.mercyUntil = world.step + world.wayfarerDef.mercy;
  o.fellAt = -1;
  o.liftAt = -1;
  o.lifted++;
  emit(world, 'wayfarer_lifted', w.x, w.z, { amount: world.colossusDef.coreEnergy.lift });
}

export function runObjective(world: World): void {
  if (world.ended) return;
  const o = world.objective;
  for (const e of world.events) {
    if (e.type === 'hollow_died') {
      o.defeated++;
      if (e.ref !== undefined) o.kinds[e.ref] = (o.kinds[e.ref] ?? 0) + 1;
    } else if (e.type === 'zone_broken') o.zonesBroken++;
  }

  const c = world.colossus;
  if (c.vitality <= 0) {
    endMap(world, 'colossus');
    return;
  }

  // The fall: the core flares at once and spends its energy, or the map is lost.
  const w = world.wayfarer;
  if (w.health <= 0 && o.fellAt < 0) {
    o.fellAt = world.step;
    const cost = world.colossusDef.coreEnergy.lift;
    if (c.energy < cost) {
      endMap(world, 'wayfarer');
      return;
    }
    c.energy -= cost;
    o.liftAt = world.step + LIFT_STEPS;
    chargeLift(world, LIFT_STEPS);
  }
  if (o.liftAt >= 0 && world.step >= o.liftAt) lift(world);

  // A boss's map is won by its defeat: arrived with it alive (no arena held it), the map waits for its fall.
  if (c.arrived && w.health > 0 && wakeBand(world) === 'wake' && bossBeaten(world)) endMap(world);
}
