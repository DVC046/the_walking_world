// Trail of Light (docs/game/09-progression.md#boons, the `dash_trail` effect, docs/systems/progression.md#the-effects):
// with the effect held (`world.stats.trail`), a dash lays a line of light `TRAIL_WIDTH` m wide from where it starts to
// where it ends. From `every` steps after the dash starts the line burns every `every` steps, `lasts` steps past the
// dash's end: each Hollow any part of which it touches takes `damage` through the damage path (its armour, the
// Wayfarer's `elite_damage`), the `hit` carrying the id of what gave the trail. The lines are in the skills' state and
// the hash. A trail never hurts the Wayfarer or the colossus.
import { circle, inShape, line } from '../../attack/shape';
import { type Health, hitTarget } from '../../damage';
import { wayfarerBlowTaken } from '../../stats';
import type { World } from '../../world';
import type { SkillsState } from './state';
import type { SkillTargets } from './targets';

/** How wide a dash's line of light is, in m. */
export const TRAIL_WIDTH = 1;

/** A line a dash laid. */
export interface TrailLine {
  /** Where the dash started and where its line reaches (the Wayfarer, until the line stops growing). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** The last step its end follows the Wayfarer: the step after the dash's last. */
  grows: number;
  /** The last step it burns. */
  until: number;
  /** The step it burns next. */
  next: number;
}

const scratch: Health = { health: 0 };

/** The Hollow standing on a line, hurt by `damage`. */
function burn(
  world: World,
  l: TrailLine,
  damage: number,
  ref: string,
  targets: SkillTargets,
  hits: number[],
): void {
  const len = Math.hypot(l.x1 - l.x0, l.z1 - l.z0);
  const shape =
    len > 1e-6 ? line(l.x0, l.z0, l.x1, l.z1, len, TRAIL_WIDTH) : circle(l.x0, l.z0, TRAIL_WIDTH / 2);
  for (let i = 0; i < targets.count; i++) {
    if (!((targets.health[i] ?? 0) > 0)) continue;
    const x = targets.x[i] ?? 0;
    const z = targets.z[i] ?? 0;
    if (!inShape(shape, x, z, targets.radius[i] ?? 0)) continue;
    scratch.health = targets.health[i] ?? 0;
    const armour = targets.armour?.[i];
    hitTarget(world, scratch, i, x, z, damage, {
      ref,
      ...(armour === undefined ? {} : { armour }),
      taken: wayfarerBlowTaken(world, targets, i),
    });
    targets.health[i] = scratch.health;
    hits.push(i);
  }
}

/**
 * The trail's part of a step, after the dash's: a dash that started this step lays a line (with the effect held); a
 * growing line's end follows the Wayfarer; a line past its last step goes; a line due burns. Returns the bodies hit.
 */
export function runTrail(world: World, state: SkillsState, targets: SkillTargets): number[] {
  const t = world.stats.trail;
  const w = world.wayfarer;
  const lines = state.trail;
  const steps = state.dash.action.steps;
  if (t && state.dashLast >= 0 && world.step === state.dashLast - steps + 1) {
    const grows = state.dashLast + 1;
    lines.push({
      x0: w.x,
      z0: w.z,
      x1: w.x,
      z1: w.z,
      grows,
      until: grows + t.lasts,
      next: world.step + t.every,
    });
  }
  const hits: number[] = [];
  let kept = 0;
  for (const l of lines) {
    if (world.step > l.until) continue;
    lines[kept++] = l;
    if (world.step <= l.grows) {
      l.x1 = w.x;
      l.z1 = w.z;
    }
    if (!t || world.step < l.next) continue;
    l.next = world.step + t.every;
    burn(world, l, t.damage, t.source, targets, hits);
  }
  lines.length = kept;
  return hits;
}
