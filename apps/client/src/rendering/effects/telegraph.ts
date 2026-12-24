// What a warning shows (docs/game/07-fairness.md#how-danger-shows, docs/game/compendium/effects.md): its shape on
// the ground, the shape fixed when it starts, filling toward the strike and gone exactly when the hit lands; ember
// for harm, teal for the colossus's help. No three here: Telegraphs.tsx draws what these say.
import type { AttackState } from '@ww/game-core';

/** How filled a warning is at `now` (in steps, the session's drawn time): 0 at its start, toward 1 at its strike; −1 when it shows nothing. */
export function warningFill(
  attack: Pick<AttackState, 'warned' | 'strikeAt' | 'struck'>,
  now: number,
): number {
  if (attack.struck || now >= attack.strikeAt) return -1;
  const span = attack.strikeAt - attack.warned;
  if (!(span > 0)) return -1;
  return Math.min(1, Math.max(0, (now - attack.warned) / span));
}

/** Harm (ember) is anything a Hollow does or anything that hurts the Wayfarer; the rest is the colossus's help (teal). */
export function isHarm(attack: Pick<AttackState, 'owner' | 'damage'>): boolean {
  return attack.owner >= 0 || attack.damage > 0;
}

/**
 * How filled a support's wind-up is at `now` (card M1.C2): begun on step `start` (its `support_charged`), striking
 * `steps` later; −1 when it shows nothing. The colossus's help, drawn teal like its other warnings.
 */
export function windupFill(start: number, steps: number, now: number): number {
  if (start < 0 || !(steps > 0)) return -1;
  const k = (now - start) / steps;
  return k >= 1 ? -1 : Math.min(1, Math.max(0, k));
}
