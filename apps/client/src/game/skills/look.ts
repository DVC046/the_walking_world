// The skills and the giant's answer, as numbers for the screen (card M1.C2, docs/systems/effects.md#skills): what
// the skill buttons paint, the colossus's moments (`slam`, `sweep`, `stagger`) timed to the simulation's strikes, and
// the camera's shake. No three and no DOM: the buttons (input/controls.tsx), the colossus (ColossusActor.tsx) and the
// effects (SkillEffects.tsx) read these. Rules match the support's trigger and action kinds, never a content id.
import { cooldownShare, markInReach, type SimEvent, type SupportState, type World } from '@ww/game-core';
import type { SkillPaint } from '../../ui/kit/SkillButton';

export type SkillSlotName = 'dash' | 'burst' | 'mark';
export type SkillsPaint = Record<SkillSlotName, SkillPaint>;

/** The support that answers the Guardian's Mark (the first mark-triggered one), if the colossus has one. */
export function markSupport(world: Pick<World, 'supports'>): SupportState | undefined {
  return world.supports.find((s) => s.def.trigger.kind === 'mark');
}

/** The core energy one mark costs the colossus, shown on the button; undefined when nothing answers marks. */
export function markCost(world: Pick<World, 'supports'>): number | undefined {
  return markSupport(world)?.def.energy;
}

/**
 * Whether a mark placed now would fail (the button shows it blocked; the aim preview turns ember): the Wayfarer beyond
 * the colossus's reach, too little core energy, the answer busy or resting, the colossus staggered, or nothing answers.
 */
export function markBlocked(world: World): boolean {
  const s = markSupport(world);
  if (!s) return true;
  const c = world.colossus;
  return (
    !markInReach(world, world.skills) ||
    c.energy < s.def.energy ||
    s.windup > 0 ||
    s.cooldown > 0 ||
    c.staggerUntil >= world.step
  );
}

export function makeSkillsPaint(): SkillsPaint {
  return {
    dash: { cooldown: 0, blocked: false },
    burst: { cooldown: 0, blocked: false },
    mark: { cooldown: 0, blocked: false },
  };
}

/** The three buttons' rings and states now, written into `out` (one object for the whole session). */
export function paintSkills(world: World, out: SkillsPaint): SkillsPaint {
  const skills = world.skills;
  const down = world.wayfarer.health <= 0;
  out.dash.cooldown = cooldownShare(skills, 'dash');
  out.dash.blocked = down;
  out.burst.cooldown = cooldownShare(skills, 'burst');
  out.burst.blocked = down;
  out.mark.cooldown = cooldownShare(skills, 'mark');
  out.mark.blocked = down || markBlocked(world);
  return out;
}

// ── the colossus's moments ──────────────────────────────────────────────────────────────────────

/** The clip each support's action plays, and the share of the clip where its blow lands (the asset's keys). */
export const MOMENT_CLIPS: Readonly<Record<string, { clip: string; hit: number; arms: boolean }>> = {
  slam: { clip: 'slam', hit: 0.7, arms: true },
  sweep: { clip: 'sweep', hit: 0.6, arms: true },
  // The Resonance Pulse (card M4.C6): the body rises and the core swells, the wave leaving at its height.
  pulse: { clip: 'pulse', hit: 0.4, arms: false },
};

/** A clip the colossus plays once over the walk: started on `start` (a step), `rate` of the clip a step. */
export interface Moment {
  clip: string;
  start: number;
  rate: number;
  /** The clip moves the arms: the limbs leave their feet for it (the slam's fists, the sweep's arm). */
  arms: boolean;
  /** The support it shows (−1: a stagger). */
  subject: number;
}

/**
 * The moment an event starts, if any: a support winding up plays its action's clip so that its blow lands on the
 * strike's step (`support_charged`: `amount` steps to the strike); a stagger plays `stagger` over its steps.
 */
export function momentFrom(e: SimEvent, world: Pick<World, 'supports'>): Moment | null {
  if (e.type === 'support_charged') {
    const s = world.supports[e.subject ?? -1];
    const spec = s ? MOMENT_CLIPS[s.def.action.kind] : undefined;
    if (!spec) return null;
    const steps = Math.max(1, e.amount ?? 1);
    return {
      clip: spec.clip,
      start: e.step,
      rate: spec.hit / steps,
      arms: spec.arms,
      subject: e.subject ?? -1,
    };
  }
  if (e.type === 'staggered') {
    return { clip: 'stagger', start: e.step, rate: 1 / Math.max(1, e.amount ?? 1), arms: false, subject: -1 };
  }
  return null;
}

/** How far through its clip a moment is at `now` (steps): 0 → 1, past 1 when it is over. */
export function momentPhase(m: Moment, now: number): number {
  return Math.max(0, (now - m.start) * m.rate);
}

/** Its weight over the walk at `phase`: eased in over the first 8 %, out over the last 15 %, 0 when over. */
export function momentWeight(phase: number): number {
  if (!(phase >= 0) || phase >= 1) return 0;
  return Math.min(1, phase / 0.08, (1 - phase) / 0.15);
}

// ── blows ───────────────────────────────────────────────────────────────────────────────────────

/** The camera's shake for a blow: its height (m) `age` s after it, from `amp`, gone after `seconds`. */
export function shakeOffset(age: number, amp: number, seconds: number, hz: number): number {
  if (!(age >= 0) || age >= seconds) return 0;
  const fade = 1 - age / seconds;
  return amp * fade * fade * Math.sin(2 * Math.PI * hz * age);
}

/** A blow's shake, faded by the Wayfarer's distance from it (m); 0 past `range`. */
export function shakeAmp(amp: number, distance: number, range: number): number {
  return amp * Math.max(0, 1 - distance / range);
}

/** The steps and where a mark is shown: placed and not yet answered (the strike's step) nor failed. */
export function markShown(
  skills: Pick<World['skills'], 'markAt' | 'answerAt'>,
  failedAt: number,
  now: number,
): boolean {
  return skills.markAt >= 0 && failedAt < skills.markAt && now >= skills.markAt - 1 && now < skills.answerAt;
}
