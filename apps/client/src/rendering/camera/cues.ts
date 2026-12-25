// What the play screen's camera reads from the simulation (card M2.C2): whether an attack warns at the Wayfarer (no
// colossus moment then, ADR 0024), and the Mark's answer: from a slam's wind-up until just after its blow the view holds
// the strike and the colossus's fists beside the Wayfarer (the slam plays at the giant's front, often up the screen
// from a fight behind it), by the framing rather than a moment, so a fight's warnings never take it away. By the
// support's action kind, never its id (ADR 0013). No three here: `Play.tsx` hands the points to the rig.
import { inShape, type SimEvent, type World } from '@ww/game-core';
import { VIEW_DIRECTION } from './framing';

/** How near the edge of a warning's shape the Wayfarer counts as inside it, in m (its own radius and a little). */
export const THREAT_PAD = 0.6;
/** The view holds a slam from its wind-up until this long after its strike, in steps (0.6 s). */
export const SLAM_AFTER = 36;
/** The colossus's fists over a slam: this far ahead of its body centre, this high, in m (its asset's arm sockets). */
export const FISTS_AHEAD = 5;
export const FISTS_HIGH = 6;

/** Whether an attack still warning would strike the Wayfarer standing at (x, z). */
export function threatened(world: Pick<World, 'attacks'>, x: number, z: number): boolean {
  for (const a of world.attacks)
    if (!a.struck && a.damage > 0 && inShape(a.shape, x, z, THREAT_PAD)) return true;
  return false;
}

interface Point {
  x: number;
  z: number;
}

/** A slam to show: where it strikes, the fists over it, and the step it strikes. */
export interface Slam {
  strike: Point;
  fists: { x: number; y: number; z: number };
  step: number;
}

/**
 * Follows the slams the colossus winds up: `update` reads a frame's events (each step's once, however many frames
 * read them) and returns, while a slam is shown, the ground points the view should hold: the strike, and the point
 * on the ground behind the fists that the camera sees them against (so that their height is in the frame too).
 */
export class SlamCue {
  /** The last slam (the dev handle reports it). */
  last: Slam | null = null;
  private readStep = -1;
  private readonly points: Point[] = [
    { x: 0, z: 0 },
    { x: 0, z: 0 },
  ];
  private readonly none: Point[] = [];

  update(
    events: readonly SimEvent[],
    world: Pick<World, 'supports'>,
    now: number,
    colossus: Point & { heading: number },
  ): readonly Point[] {
    let newest = this.readStep;
    for (const e of events) {
      if (e.step <= this.readStep) continue;
      newest = Math.max(newest, e.step);
      if (e.type !== 'support_charged') continue;
      if (world.supports[e.subject ?? -1]?.def.action.kind !== 'slam') continue;
      const fists = {
        x: colossus.x + Math.sin(colossus.heading) * FISTS_AHEAD,
        y: FISTS_HIGH,
        z: colossus.z + Math.cos(colossus.heading) * FISTS_AHEAD,
      };
      this.last = { strike: { x: e.x, z: e.z }, fists, step: e.step + Math.max(1, e.amount ?? 1) };
    }
    this.readStep = newest;
    const slam = this.last;
    if (!slam || now > slam.step + SLAM_AFTER) return this.none;
    const [strike, fists] = this.points as [Point, Point];
    strike.x = slam.strike.x;
    strike.z = slam.strike.z;
    // Down the camera's line of sight from the fists to the ground.
    const back = slam.fists.y / VIEW_DIRECTION.y;
    fists.x = slam.fists.x - VIEW_DIRECTION.x * back;
    fists.z = slam.fists.z - VIEW_DIRECTION.z * back;
    return this.points;
  }
}
