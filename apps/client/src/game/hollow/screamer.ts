// The Screamer's part on screen (card M3.C3, docs/systems/effects.md#projectiles): the Hollow a scream hastens burn
// ember-hot while their haste runs (the table's `haste`, `hasteUntil`: hollow.md), and every spit still in its
// owner's mouth is traced back to the one that spat it: the HUD lights an edge mark toward an owner off the screen as
// it winds up (ui/hud/Hud.tsx), and the ball's trail comes in from that edge. No three here.
import type { HollowTable, ProjectileTable } from '@ww/game-core';
import { inMouth } from '../../rendering/effects/projectiles';

/** The haste's tint at its height: multipliers of the body's colour (warm, apart from the tell's violet). */
export const HASTE_TINT = [1.6, 1.05, 0.6] as const;
/** Steps over which a haste's glow fades before it ends. */
export const HASTE_FADE = 30;

/** How strongly body `i` shows its haste at `now` (steps): 0 for none, beating near 1 while it runs, fading out. */
export function hasteGlow(t: Pick<HollowTable, 'haste' | 'hasteUntil'>, i: number, now: number): number {
  const until = t.hasteUntil[i] ?? -1;
  if (until < 0 || now > until || (t.haste[i] ?? 1) <= 1) return 0;
  const left = Math.min(1, (until - now) / HASTE_FADE);
  return left * (0.75 + 0.25 * Math.sin(now * 0.6));
}

/**
 * The bodies winding up a spit at `now` (its projectile still in their mouth), into `out` (at most its length, in slot
 * order); returns how many. The HUD marks each one off the screen.
 */
export function spitters(
  p: ProjectileTable,
  hollow: Pick<HollowTable, 'used'>,
  now: number,
  out: number[],
): number {
  let n = 0;
  for (let i = 0; i < p.count && n < out.length; i++) {
    if (!inMouth(p, i, now)) continue;
    const owner = p.owner[i] ?? -1;
    if (owner >= 0 && hollow.used[owner] === 1) out[n++] = owner;
  }
  return n;
}
