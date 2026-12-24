// The pickups' system (docs/systems/exploration.md#pickups), in the `pickups` slot after the sites. In order: what fell
// this step drops (a fallen Hollow's `drops`, a found site's rewards), a fallen Wayfarer lets its relic fall, pickups
// within the pickup radius (× the Wake's `pickup` inside it) drift in and are taken on touch, a relic is taken by holding
// `interact` beside it, and a relic carried into the Wake is delivered. Rules read the resource's kind and flags, never
// an id (ADR 0013).
import { dcos, dsin } from '@ww/shared';
import { wakeBand } from '../colossus/wake';
import { Button } from '../input';
import { INTERACT_RADIUS } from '../sites/system';
import { emit, stream, type World } from '../world';
import type { PickupsState } from './state';

/** A drifting pickup flies to the Wayfarer at this speed, in m/s: faster than it runs. */
export const DRIFT_SPEED = 10;
/** Pickups dropped together lie this far apart, in m (a sunflower round the spot). */
const SCATTER = 0.35;

/** Whether the Wayfarer carries a relic now: its speed falls, Dash is locked. */
export function isCarrying(world: World): boolean {
  return world.pickups.carrying >= 0;
}

/** The share of its speed the Wayfarer runs at now: a carried relic's `carrySpeed`, else 1. */
export function carrySpeed(world: World): number {
  const p = world.pickups;
  if (p.carrying < 0) return 1;
  return p.resources[p.carrying]?.carrySpeed ?? 1;
}

/** The pickup radius now, in m: the Wayfarer's, × the Wake's `pickup` inside it. */
export function pickupRadius(world: World): number {
  const r = world.wayfarerDef.pickupRadius;
  return wakeBand(world) === 'wake' ? r * world.colossusDef.wake.pickup : r;
}

/** Drops `amount` of the resource at index `res` round (x, z), the `k`-th of the drop. */
function drop(state: PickupsState, res: number, amount: number, x: number, z: number, k: number): void {
  const rad = SCATTER * Math.sqrt(k);
  const a = k * 2.399963229728653;
  state.lying.push({ x: x + dsin(a) * rad, z: z + dcos(a) * rad, res, amount, drifting: false });
}

function indexOf(state: PickupsState, id: string): number {
  return state.resources.findIndex((r) => r.id === id);
}

/** What fell this step drops: a fallen Hollow's fragments and its table rolled, a found site's gains. */
function dropFallen(world: World): void {
  const state = world.pickups;
  for (const e of world.events) {
    if (e.type === 'hollow_died' && e.ref !== undefined) {
      const def = Object.hasOwn(world.content.enemies, e.ref) ? world.content.enemies[e.ref] : undefined;
      if (!def) continue;
      let k = 0;
      if (def.drops.fragments > 0 && state.fragment >= 0)
        drop(state, state.fragment, def.drops.fragments, e.x, e.z, k++);
      const rng = stream(world, 'drops');
      for (const entry of def.drops.table) {
        if (!rng.chance(entry.chance)) continue;
        const res = indexOf(state, entry.resource);
        if (res >= 0) drop(state, res, entry.count, e.x, e.z, k++);
      }
    } else if (e.type === 'site_found') {
      const site = world.sites.list.find((s) => s.site.index === e.subject);
      if (!site) continue;
      let k = 0;
      for (const g of site.gained) {
        const res = indexOf(state, g.resource);
        if (res >= 0 && g.amount > 0) drop(state, res, g.amount, e.x, e.z, k++);
      }
    }
  }
}

/** Takes the pickup: counted (a relic is carried instead), `pickup` at the Wayfarer (`ref` the resource, `amount`). */
function take(world: World, i: number): void {
  const state = world.pickups;
  const p = state.lying[i];
  if (!p) return;
  state.lying.splice(i, 1);
  const res = state.resources[p.res];
  if (!res) return;
  if (res.carried) {
    state.carrying = p.res;
    state.carried = p.amount;
  } else state.taken[p.res] = (state.taken[p.res] ?? 0) + p.amount;
  const w = world.wayfarer;
  emit(world, 'pickup', w.x, w.z, { ref: res.id, amount: p.amount });
}

/** The pickups' part of a step. */
export function runPickups(world: World): void {
  if (world.ended) return;
  const state = world.pickups;
  dropFallen(world);
  const w = world.wayfarer;

  // Fallen: the relic falls where the Wayfarer lies (it can be taken again), and nothing drifts while it lies there.
  if (w.health <= 0) {
    if (state.carrying >= 0) {
      state.lying.push({ x: w.x, z: w.z, res: state.carrying, amount: state.carried, drifting: false });
      state.carrying = -1;
      state.carried = 0;
    }
    for (const p of state.lying) p.drifting = false;
    return;
  }

  const reach = pickupRadius(world);
  const reach2 = reach * reach;
  const flight = DRIFT_SPEED / 60;
  const interact2 = INTERACT_RADIUS * INTERACT_RADIUS;
  // Holding `interact` takes a relic, unless the hold is opening a site.
  const reaching = (world.input.held & Button.interact) !== 0 && world.sites.channel < 0;
  for (let i = 0; i < state.lying.length; ) {
    const p = state.lying[i] as (typeof state.lying)[number];
    const res = state.resources[p.res];
    const dx = w.x - p.x;
    const dz = w.z - p.z;
    const d2 = dx * dx + dz * dz;
    if (!res) {
      i++;
      continue;
    }
    if (res.carried) {
      if (reaching && state.carrying < 0 && d2 <= interact2) {
        take(world, i);
        continue;
      }
      i++;
      continue;
    }
    if (!p.drifting && res.magnet && d2 <= reach2) p.drifting = true;
    const touch = world.wayfarerDef.radius + res.radius;
    if (p.drifting) {
      const d = Math.sqrt(d2);
      if (d <= touch + flight) {
        take(world, i);
        continue;
      }
      p.x += (dx / d) * flight;
      p.z += (dz / d) * flight;
    } else if (d2 <= touch * touch) {
      take(world, i);
      continue;
    }
    i++;
  }

  // A relic carried into the Wake is delivered: kept by the map, `relic_delivered` at the Wayfarer.
  if (state.carrying >= 0 && wakeBand(world) === 'wake') {
    const res = state.resources[state.carrying];
    state.taken[state.carrying] = (state.taken[state.carrying] ?? 0) + state.carried;
    if (res) {
      state.delivered.push(res.id);
      emit(world, 'relic_delivered', w.x, w.z, { ref: res.id, amount: state.carried });
    }
    state.carrying = -1;
    state.carried = 0;
  }
}
