// The colossus's supports as state (docs/game/04-colossus.md#supports, docs/systems/colossus.md#supports): each
// support of its data, in that order, idle or winding up toward a strike whose shape is fixed when the wind-up starts,
// and its rest. The defs are content with the effects held folded in (`stats.ts`); everything else is whole steps or world m, all in the hash.
import type { Support } from '@ww/shared/schemas';
import type { Shape } from '../../attack/shape';
import { hashShape } from '../../attack/system';
import type { Hasher } from '../../hash';
import type { World } from '../../world';

export interface SupportState {
  /** The content's support with the effects held folded in (`stats.ts`). */
  def: Support;
  /** Steps before it may start again; 0 is ready. */
  cooldown: number;
  /** Steps until it strikes, counting this one; 0: idle. */
  windup: number;
  /** What it will strike, fixed at the start of its wind-up; null while idle. */
  shape: Shape | null;
  /** The way its blow shoves (a unit vector); (0, 0): away from the shape's centre. */
  pushX: number;
  pushZ: number;
  /** The step of the mark it answers (the skills' `markAt`); −1 for none. */
  mark: number;
  /** Strikes so far. */
  fired: number;
}

/** What the supports are made from: the world's colossus and content. */
export type SupportsOwner = Pick<World, 'colossusDef' | 'content'>;

/** The idle supports of the world's colossus. Throws when the content lacks one. */
export function createSupports(world: SupportsOwner): SupportState[] {
  return world.colossusDef.supports.map((id) => {
    const def = Object.hasOwn(world.content.supports, id) ? world.content.supports[id] : undefined;
    if (def === undefined) throw new RangeError(`createSupports: no support "${id}" in the content`);
    return { def, cooldown: 0, windup: 0, shape: null, pushX: 0, pushZ: 0, mark: -1, fired: 0 };
  });
}

/** Their part of the world's hash, in order. */
export function hashSupports(h: Hasher, list: readonly SupportState[]): void {
  h.u32(list.length);
  for (const s of list) {
    h.int(s.cooldown).int(s.windup).f64(s.pushX).f64(s.pushZ).int(s.mark).int(s.fired);
    h.bool(s.shape !== null);
    if (s.shape) hashShape(h, s.shape);
  }
}
