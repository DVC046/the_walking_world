// The learner (docs/systems/lessons.md#the-scripted-first-journey): a scripted player who does what the lesson on screen
// says, and otherwise guards the colossus as the guardian does (scripted/players.ts). It reads only what a player sees:
// the line's arrow (a button to press or hold, a place to go to), the sites, the Wayfarer. It finds its way to a site
// down its own flow field (hollow/flow.ts), a cache of positions. No content id (ADR 0013).
import { aimFlow, createFlowField, type FlowField, flowAt, seesStraight } from '../hollow/flow';
import { Button, type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
import { cellBlocks } from '../move/collide';
import { guardian, type Player } from '../scripted/players';
import { INTERACT_RADIUS } from '../sites/system';
import type { World } from '../world';
import { nearestSite } from './signals';
import { shownLesson } from './state';

/** Buttons the learner holds while their lesson shows (a hold); the others it taps every other step. */
const HELD = new Set(['recall', 'interact']);

function site(world: World): { x: number; z: number } | null {
  const s = world.sites.list[nearestSite(world, Number.POSITIVE_INFINITY)];
  return s ? s.site.at : null;
}

/** The cells two out from a site's own, beyond the footprint its model blocks (SITE_BLOCK) and within reach. */
const BESIDE = [
  [2, 0],
  [-2, 0],
  [0, 2],
  [0, -2],
] as const;

/** Where the learner walks to reach a site: the open cell beside it nearest the Wayfarer, else the site itself. */
function approach(world: World, at: { x: number; z: number }): { x: number; z: number } {
  const w = world.wayfarer;
  let best = at;
  let bestD = Number.POSITIVE_INFINITY;
  for (const [dx, dz] of BESIDE) {
    const cx = Math.floor(at.x) + dx;
    const cz = Math.floor(at.z) + dz;
    if (cellBlocks(world.map, cx, cz)) continue;
    const d = (cx + 0.5 - w.x) ** 2 + (cz + 0.5 - w.z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = { x: cx + 0.5, z: cz + 0.5 };
    }
  }
  return best;
}

/** A learner: the lesson's button, the way to a site the lesson points to and its channel there, else the guardian. */
export function learner(seed: string): Player {
  const guard = guardian(seed);
  let exploring = false;
  let field: FlowField | null = null;
  const way = { x: 0, z: 0 };
  return (world): InputFrame => {
    const fallback = guard(world);
    // Before the offer: a shrine found opens one in the same step, and the paused steps' events are the offer's.
    if (world.events.some((e) => e.type === 'site_found')) exploring = false;
    if (world.resonator.offer) return { ...NEUTRAL_FRAME, choose: 0 };
    const arrow = shownLesson(world.lessons)?.arrow;
    if (
      (arrow?.to === 'place' && arrow.place === 'site') ||
      (arrow?.to === 'button' && arrow.button === 'interact')
    )
      exploring = true;
    let frame = fallback;
    if (exploring) {
      const at = site(world);
      if (!at) exploring = false;
      else {
        const w = world.wayfarer;
        const dx = at.x - w.x;
        const dz = at.z - w.z;
        const close = dx * dx + dz * dz < (INTERACT_RADIUS - 0.5) ** 2;
        field ??= createFlowField(world.map);
        const to = approach(world, at);
        aimFlow(field, world.map, to.x, to.z);
        const straight =
          seesStraight(world.map, w.x, w.z, at.x, at.z, world.wayfarerDef.radius) ||
          !flowAt(field, world.map, w.x, w.z, way);
        frame = {
          ...NEUTRAL_FRAME,
          ...(close ? {} : straight ? quantizeMove(dx, dz) : quantizeMove(way.x, way.z)),
          buttons: dx * dx + dz * dz < INTERACT_RADIUS ** 2 ? Button.interact : 0,
        };
      }
    }
    // A button lesson: its button, held or tapped; the colossus's answer: another mark.
    const button =
      arrow?.to === 'button' ? arrow.button : arrow?.to === 'place' && arrow.place === 'mark' ? 'mark' : null;
    if (button && (HELD.has(button) || world.step % 2 === 0))
      frame = { ...frame, buttons: frame.buttons | Button[button] };
    return frame;
  };
}
