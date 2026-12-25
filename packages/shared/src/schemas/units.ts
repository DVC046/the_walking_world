// The units and floors every content kind shares (docs/game/07-fairness.md#the-floors): durations in
// simulation steps (60 a second, ADR 0002), distances in metres (a map cell is 1 m).
import { z } from 'zod';
import { ContentId, TextKey } from './common';

export const STEPS_PER_SECOND = 60;
/** The least warning before anything hurts the Wayfarer: half a second. */
export const MIN_WARNING_STEPS = 30;
/** The least warning before an area wider than `BIG_AREA` hurts the Wayfarer: one second. */
export const MIN_BIG_WARNING_STEPS = 60;
/** An attack area wider than this radius (m) is big and needs the longer warning. */
export const BIG_AREA = 3;
/** The most one hit may take from the Wayfarer's health (the Wayfarer has 100). */
export const MAX_HIT_DAMAGE = 35;
/** A map module is a square of this many cells (docs/game/06-maps.md#modules). */
export const MODULE_SIZE = 24;
/** Nothing spawns closer to the Wayfarer than this (m). */
export const MIN_SPAWN_DISTANCE = 14;
/** The walk from the route to any site and back takes at most this many seconds at the Wayfarer's speed. */
export const MAX_SITE_RETURN = 45;
/** The Wayfarer interacts with a site from this far from its centre, in m. */
export const INTERACT_RADIUS = 2.5;
/**
 * A site's model stands on its `S` cell and the cells this many round it, which block (a 3 m square): the Wayfarer
 * stands at its edge, 1.9 m from the centre, within `INTERACT_RADIUS` (docs/systems/worldgen.md#sites).
 */
export const SITE_BLOCK = 1;

export const steps = z.number().int().min(0).max(36_000);
export const metres = z.number().min(0).max(120);
export const damage = z.number().int().min(0).max(MAX_HIT_DAMAGE);
/** Damage to the colossus or to the Hollow: larger numbers, no player floor. */
export const bigDamage = z.number().int().min(0).max(2_000);
export const multiplier = z.number().min(0).max(4);
export const share = z.number().min(0).max(1);
export const named = { id: ContentId, name: TextKey, hint: TextKey };
