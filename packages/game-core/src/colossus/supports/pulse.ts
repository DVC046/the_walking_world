// The Resonance Pulse (docs/game/04-colossus.md#supports, docs/systems/colossus.md#supports): a support whose trigger
// is `wayfarer_low` and whose action is a `pulse`, a wave round the colossus's centre. It starts by itself when the
// Wayfarer stands inside the Wake below the trigger's share of its health; its strike burns and shoves the Hollow in
// the wave and heals the Wayfarer standing in it (never shoving it). A fallen Wayfarer's lift is its wave too
// (docs/game/03-wayfarer.md#falling): the objective pays the lift's energy and `chargeLift` winds the pulse up to strike
// when the lift lands, whatever its rest; the Wayfarer is then set down beside the colossus (objective/system.ts).
import type { Support } from '@ww/shared/schemas';
import { circle, inShape, type Shape } from '../../attack/shape';
import { emit, type World } from '../../world';
import { forbids } from '../combat/state';
import { wakeBand } from '../wake';
import type { SupportState } from './state';

/** Whether the Wayfarer stands in the Wake, alive and below `below` of its health. */
export function wayfarerLow(world: World, below: number): boolean {
  const w = world.wayfarer;
  return w.health > 0 && w.health < below * w.maxHealth && wakeBand(world) === 'wake';
}

/** Heals a standing Wayfarer inside the wave's shape by `heal`, up to its health. Returns what it gained. */
export function healInPulse(world: World, shape: Shape, heal: number): number {
  const w = world.wayfarer;
  if (!(w.health > 0) || heal <= 0 || !inShape(shape, w.x, w.z, world.wayfarerDef.radius)) return 0;
  const before = w.health;
  w.health = Math.min(w.maxHealth, w.health + heal);
  return w.health - before;
}

/** The index of the colossus's pulse (the first support whose action is a pulse); −1 for none. */
export function pulseIndex(world: World): number {
  return world.supports.findIndex((s) => s.def.action.kind === 'pulse');
}

/**
 * The lift's wave: at a fall paid for, the pulse winds up for `steps` (the lift's) round the colossus, its energy
 * already paid by the lift and its rest ignored; a wind-up of its own is taken over. Nothing when the colossus has no
 * pulse or its action is forbidden now (a stagger, a zone that silences it): the lift lands without a wave.
 */
export function chargeLift(world: World, steps: number): void {
  const index = pulseIndex(world);
  const s: SupportState | undefined = world.supports[index];
  if (!s || forbids(world, 'pulse')) return;
  const a = s.def.action as Extract<Support['action'], { kind: 'pulse' }>;
  const c = world.colossus;
  const shape = circle(c.x, c.z, a.radius);
  s.shape = shape;
  s.pushX = 0;
  s.pushZ = 0;
  s.mark = -1;
  s.windup = steps;
  emit(world, 'support_charged', shape.x, shape.z, { subject: index, amount: steps, ref: s.def.id, shape });
}
