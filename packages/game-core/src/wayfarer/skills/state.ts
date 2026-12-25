// The three skills' state (docs/game/03-wayfarer.md#skills, docs/systems/skills.md): their data by slot, the
// steps of rest left, a press waiting in the buffer, and what each has under way (a dash, a wind-up, the last mark).
// The defs are content with the effects held folded in (`stats.ts`); everything else is whole steps or world m, and all of it is in the hash.
import type { Skill, SkillSlot } from '@ww/shared/schemas';
import type { Hasher } from '../../hash';
import type { World } from '../../world';
import type { TrailLine } from './trail';

/** The slots in their order on screen and in the step (docs/game/03-wayfarer.md#skills). */
export const SKILL_SLOTS: readonly SkillSlot[] = ['dash', 'burst', 'mark'];

/** A press waits this many steps for its skill to be ready (docs/game/14-controls.md#rules). */
export const BUFFER_STEPS = 6;

type ActionOf<K extends SkillSlot> = Extract<Skill['action'], { kind: K }>;

/** A skill of one slot, its action narrowed to that slot's kind. */
export type SkillOf<K extends SkillSlot> = Skill & { readonly slot: K; readonly action: ActionOf<K> };

export interface SlotState {
  /** Steps before it may be used again; 0 is ready. */
  cooldown: number;
  /** What the last use set `cooldown` to (a refund is a share of it). */
  full: number;
  /** Steps a press still waits, counting this one; 0 for none. */
  buffer: number;
  /** Uses so far. */
  uses: number;
}

export interface SkillsState {
  /** The content's skills with the effects held folded in (`stats.ts`). */
  dash: SkillOf<'dash'>;
  burst: SkillOf<'burst'>;
  mark: SkillOf<'mark'>;
  readonly slots: Record<SkillSlot, SlotState>;
  /** The dash under way: steps it still moves (0: none), its last step (−1: none yet) and its unit direction. */
  dashSteps: number;
  dashLast: number;
  dashX: number;
  dashZ: number;
  /** Arc Burst winding up: steps until it strikes (0: none). */
  windup: number;
  /** The last mark: where, the step it was placed (−1: none yet) and the step the colossus answers. */
  markX: number;
  markZ: number;
  markAt: number;
  answerAt: number;
  /** The lines of light dashes laid (`trail.ts`, the `dash_trail` effect), oldest first. */
  readonly trail: TrailLine[];
}

function skillFor<K extends SkillSlot>(world: SkillsOwner, slot: K): SkillOf<K> {
  const id = world.wayfarerDef.skills[slot];
  const def = Object.hasOwn(world.content.skills, id) ? world.content.skills[id] : undefined;
  if (def === undefined) throw new RangeError(`createSkillsState: no skill "${id}" in the content`);
  if (def.slot !== slot || def.action.kind !== slot)
    throw new RangeError(`createSkillsState: skill "${id}" is not a ${slot}`);
  return def as SkillOf<K>;
}

const slotState = (): SlotState => ({ cooldown: 0, full: 0, buffer: 0, uses: 0 });

/** What the skills are made from: the world's Wayfarer and content. */
export type SkillsOwner = Pick<World, 'wayfarerDef' | 'content'>;

/** The ready skills of the world's Wayfarer. Throws when the content lacks one or it sits in another slot. */
export function createSkillsState(world: SkillsOwner): SkillsState {
  return {
    dash: skillFor(world, 'dash'),
    burst: skillFor(world, 'burst'),
    mark: skillFor(world, 'mark'),
    slots: { dash: slotState(), burst: slotState(), mark: slotState() },
    dashSteps: 0,
    dashLast: -1,
    dashX: 0,
    dashZ: 0,
    windup: 0,
    markX: 0,
    markZ: 0,
    markAt: -1,
    answerAt: -1,
    trail: [],
  };
}

/** Its part of the world's hash. */
export function hashSkills(h: Hasher, state: SkillsState): void {
  for (const slot of SKILL_SLOTS) {
    const s = state.slots[slot];
    h.int(s.cooldown).int(s.full).int(s.buffer).int(s.uses);
  }
  h.int(state.dashSteps).int(state.dashLast).f64(state.dashX).f64(state.dashZ).int(state.windup);
  h.f64(state.markX).f64(state.markZ).int(state.markAt).int(state.answerAt);
  h.u32(state.trail.length);
  for (const l of state.trail)
    h.f64(l.x0).f64(l.z0).f64(l.x1).f64(l.z1).int(l.grows).int(l.until).int(l.next);
}

/** Starts a slot's rest: `steps` rounded to a whole step. */
export function startCooldown(state: SkillsState, slot: SkillSlot, steps: number): void {
  const s = state.slots[slot];
  s.full = Math.max(Math.round(steps), 0);
  s.cooldown = s.full;
}

/**
 * Gives back a share of a slot's last rest (the mark the colossus could not answer refunds half, 03-wayfarer.md#skills).
 */
export function refundCooldown(state: SkillsState, slot: SkillSlot, share: number): void {
  const s = state.slots[slot];
  s.cooldown = Math.max(s.cooldown - Math.round(s.full * Math.min(Math.max(share, 0), 1)), 0);
}

/** Whether an invulnerable dash moves the Wayfarer this step: the colossus's pushes skip it then. */
export function dashShields(state: SkillsState, step: number): boolean {
  return state.dash.action.invulnerable && step <= state.dashLast;
}

/** How much of a slot's rest is left, 1 just used to 0 ready (the HUD's ring). */
export function cooldownShare(state: SkillsState, slot: SkillSlot): number {
  const s = state.slots[slot];
  return s.full > 0 ? s.cooldown / s.full : 0;
}
