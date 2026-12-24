// The pickups' `spin` (docs/game/compendium/ashen-marches.md#resonance-fragment and its neighbours): one
// whole turn about the vertical through the node's pivot, and a bob up from rest and back, as one looping
// clip on every node named (each pivot the same point, so they turn as one). Up only: at rest the model
// stands on the floor, as the contract wants, and it never dips through it.
import type { ClipSpec, Key } from '@ww/assetkit';
import { dcos } from '@ww/shared';

const TAU = Math.PI * 2;
/** A key each eighth of a turn: the bake cuts each into small steps, the viewer's slerp takes the short way. */
const KEYS = 8;

export function spinClip(nodes: readonly string[], bob: number): ClipSpec {
  const keys = Array.from({ length: KEYS + 1 }, (_, i): Key => {
    const t = i / KEYS;
    return {
      t,
      rotate: [(TAU * i) / KEYS, 0, 0],
      translate: [0, Math.round(((bob * (1 - dcos(TAU * t))) / 2) * 1e4) / 1e4 + 0, 0],
    };
  });
  return Object.fromEntries(nodes.map((node) => [node, keys]));
}
