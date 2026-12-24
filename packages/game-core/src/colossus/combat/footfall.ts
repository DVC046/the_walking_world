// A footfall (docs/game/04-colossus.md#walking): where a foot lands, its data's damage and knockback to the Hollow
// within `footfall.radius` of the foot's centre; the Wayfarer there is pushed, never hurt.
import { circle } from '../../attack/shape';
import type { FootState, World } from '../../world';
import { strikeBlow } from './strike';

/** The landing of `foot`: strikes now. Returns the bodies hit. */
export function footfallStrike(world: World, foot: FootState): number {
  const f = world.colossusDef.footfall;
  return strikeBlow(world, {
    shape: circle(foot.x, foot.z, f.radius),
    damage: f.damage,
    knockback: f.knockback,
    pushX: 0,
    pushZ: 0,
    stun: 0,
    interrupts: false,
    ref: world.colossusDef.id,
  });
}
