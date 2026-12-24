// Pickups in the world (docs/systems/exploration.md#pickups, docs/game/09-progression.md#resources): what the Hollow and
// the sites dropped, lying where it fell until it drifts to the Wayfarer; what was taken this map, by resource; the relic
// carried (docs/game/05-exploration.md#relics-carried-home). Resources are known by their index in `resources`, the
// content's resources sorted by id, so no content id is named in code (ADR 0013).
import type { Resource } from '@ww/shared/schemas';
import type { Hasher } from '../hash';

/** One pickup lying in the world: a resource and how many, where it lies. */
export interface Pickup {
  x: number;
  z: number;
  /** Its resource's index in `PickupsState.resources`. */
  readonly res: number;
  readonly amount: number;
  /** It came within the pickup radius once: it flies to the Wayfarer until taken (a fall lets it lie again). */
  drifting: boolean;
}

export interface PickupsState {
  /** The content's resources, sorted by id: a pickup's `res` indexes it. */
  readonly resources: readonly Resource[];
  /** The resource Hollow drop as `drops.fragments` (the first of kind `fragment`), −1: none in the content. */
  readonly fragment: number;
  /** Lying in the world, in the order they dropped (taken ones leave; the rest keep their order). */
  readonly lying: Pickup[];
  /** Taken this map, by resource index: fragments and materials when picked up, a relic once delivered in the Wake. */
  readonly taken: number[];
  /** The relic carried (a resource index), −1: none. */
  carrying: number;
  /** How many of it are carried. */
  carried: number;
  /** Relic ids delivered this map, in order. */
  readonly delivered: string[];
}

export function createPickups(resources: Readonly<Record<string, Resource>>): PickupsState {
  const list = Object.keys(resources)
    .sort()
    .map((id) => resources[id] as Resource);
  return {
    resources: list,
    fragment: list.findIndex((r) => r.kind === 'fragment'),
    lying: [],
    taken: list.map(() => 0),
    carrying: -1,
    carried: 0,
    delivered: [],
  };
}

/** Fragments taken this map (they fill the Resonator, M4.A1). */
export function fragmentsTaken(state: PickupsState): number {
  let n = 0;
  state.resources.forEach((r, i) => {
    if (r.kind === 'fragment') n += state.taken[i] ?? 0;
  });
  return n;
}

/** What the map keeps, by resource id, in id order: materials taken and relics delivered (never lost with the map). */
export function keptTaken(state: PickupsState): Record<string, number> {
  const kept: Record<string, number> = {};
  state.resources.forEach((r, i) => {
    const n = state.taken[i] ?? 0;
    if (r.kind !== 'fragment' && n > 0) kept[r.id] = n;
  });
  return kept;
}

export function hashPickups(h: Hasher, state: PickupsState): void {
  h.u32(state.lying.length);
  for (const p of state.lying) h.f64(p.x).f64(p.z).int(p.res).int(p.amount).bool(p.drifting);
  h.u32(state.taken.length);
  for (const n of state.taken) h.int(n);
  h.int(state.carrying).int(state.carried);
  h.u32(state.delivered.length);
  for (const id of state.delivered) h.str(id);
}
