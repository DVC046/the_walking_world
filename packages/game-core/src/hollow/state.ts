// The Hollow on the world (docs/systems/hollow.md): their table and the caches their system keeps beside it (the
// spatial hash, the flow fields). Only the table is state; the caches are made again from it at will.
import type { Enemy } from '@ww/shared/schemas';
import type { Hasher } from '../hash';
import type { Grid } from '../move/collide';
import { type BossTable, createBossTable, hashBosses } from './boss/state';
import type { FlowField } from './flow';
import { createSpatialHash, type SpatialHash } from './grid';
import { createHollowTable, type HollowTable, hashHollow } from './table';

export interface HollowState {
  readonly table: HollowTable;
  readonly hash: SpatialHash;
  /** Toward the Wayfarer and toward the colossus, for narrow bodies and wide ones (flow.ts `WIDE`); made on first use. */
  toWayfarer: FlowField | null;
  toColossus: FlowField | null;
  toWayfarerWide: FlowField | null;
  toColossusWide: FlowField | null;
  /** Toward each slot's post, for a body withdrawing to it, as wide as the body; made on first use. */
  readonly toPost: Map<number, FlowField>;
  /** What a boss keeps beside the table (`boss/`): its phase, its attacks' clocks, its weak points. */
  readonly boss: BossTable;
}

/** The Hollow of a map: `capacity` slots (the encounter's cap) for these kinds. */
export function createHollowState(grid: Grid, defs: readonly Enemy[], capacity: number): HollowState {
  return {
    table: createHollowTable(defs, capacity),
    hash: createSpatialHash(grid.width, grid.height, capacity),
    toWayfarer: null,
    toColossus: null,
    toWayfarerWide: null,
    toColossusWide: null,
    toPost: new Map(),
    boss: createBossTable(capacity),
  };
}

export function hashHollowState(h: Hasher, state: HollowState): void {
  hashHollow(h, state.table);
  hashBosses(h, state.boss, state.table);
}
