// Events out (docs/architecture/technical-design.md#the-simulation): what happened in a step, for rendering,
// sound, the HUD and the results. They read events and state; they never write the world. The buffer is
// emptied at the start of every step, so `world.events` after `step` holds that step's events only.
import type { Shape } from './attack/shape';

/** Every event the simulation emits; a card that needs a new one adds it here. */
export const EVENT_TYPES = [
  'hit',
  'warned',
  'struck',
  'projectile_launched',
  'projectile_ended',
  'swung',
  'skill_used',
  'hollow_spawned',
  'hollow_died',
  'hollow_roused',
  'weak_point_opened',
  'weak_point_broken',
  'boss_roared',
  'wayfarer_hurt',
  'wayfarer_fell',
  'wayfarer_lifted',
  'zone_hit',
  'zone_broken',
  'footfall',
  'support_charged',
  'support_fired',
  'support_failed',
  'structure_fired',
  'mark_placed',
  'staggered',
  'siege_began',
  'obstacle_struck',
  'pickup',
  'resonator_full',
  'boon_chosen',
  'site_found',
  'relic_delivered',
  'wake_left',
  'wake_entered',
  'recalled',
  'phase',
  'elite_entered',
  'objective',
  'map_ended',
  'journey_ended',
  'lesson_shown',
  'lesson_held',
  'lesson_over',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/**
 * One event: its type, the step it happened in and its place in world units. The optional fields carry what
 * the type needs (each type's use is listed in docs/systems/simulation.md#events as cards add them).
 */
export interface SimEvent {
  readonly type: EventType;
  readonly step: number;
  readonly x: number;
  readonly z: number;
  /** The thing it happened to or came from: an index into its table (a Hollow, a zone, a support). */
  readonly subject?: number;
  /** A number: damage, an amount picked up, a choice. */
  readonly amount?: number;
  /** A content id or a name from the data (never a literal in code: ADR 0013). */
  readonly ref?: string;
  /** The area a `warned` attack will strike, fixed from its first step (docs/systems/combat.md#attacks). */
  readonly shape?: Shape;
}

/** Past this many events in one step the rest are dropped and counted: a runaway rule must not eat memory. */
export const MAX_EVENTS_PER_STEP = 512;

export interface EventBuffer {
  readonly list: SimEvent[];
  /** Events dropped this step because the buffer was full (a bug to fix, never a rule). */
  dropped: number;
}

export function createEventBuffer(): EventBuffer {
  return { list: [], dropped: 0 };
}

export function clearEvents(buffer: EventBuffer): void {
  buffer.list.length = 0;
  buffer.dropped = 0;
}

export function pushEvent(buffer: EventBuffer, event: SimEvent): void {
  if (buffer.list.length >= MAX_EVENTS_PER_STEP) {
    buffer.dropped++;
    return;
  }
  buffer.list.push(event);
}
