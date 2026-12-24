// What the colossus's body allows now (docs/game/04-colossus.md#zones, #statistics): a stagger stops its walk and its
// supports; a broken zone costs what its data says (`broken`: slower legs, an arm that cannot slam, a back whose
// structures stop) until it is mended. Rules read the kinds in the data, never a zone's name (ADR 0013).
import type { Support } from '@ww/shared/schemas';
import type { World } from '../../world';

/** Nothing has hurt it for this many steps: it recovers vitality and mends its zones. */
export const QUIET_STEPS = 300;
/** Integrity a zone mends per second while quiet (04-colossus.md#zones). */
export const MEND_PER_SECOND = 2;

/** Whether a stagger holds it this step. */
export function isStaggered(world: World): boolean {
  return world.step <= world.colossus.staggerUntil;
}

/** The share of its walking speed its body allows: 0 staggered, else every broken zone's `slow` multiplied in. */
export function walkScale(world: World): number {
  if (isStaggered(world)) return 0;
  let k = 1;
  world.colossusDef.zones.forEach((def, i) => {
    if (def.broken.kind === 'slow' && world.colossus.zones[i]?.broken) k *= def.broken.mul;
  });
  return k;
}

/** Whether a broken zone forbids this action (`no_support`), or a stagger forbids every support. */
export function forbids(world: World, action: Support['action']['kind']): boolean {
  if (isStaggered(world)) return true;
  return world.colossusDef.zones.some(
    (def, i) =>
      def.broken.kind === 'no_support' &&
      def.broken.action === action &&
      world.colossus.zones[i]?.broken === true,
  );
}

/** Whether its structures stand idle: a broken zone says `no_structures` (the turrets, M4). */
export function structuresStopped(world: World): boolean {
  return world.colossusDef.zones.some(
    (def, i) => def.broken.kind === 'no_structures' && world.colossus.zones[i]?.broken === true,
  );
}
