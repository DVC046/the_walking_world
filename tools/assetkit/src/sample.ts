// The kit's own sample: a small ancient reliquary that uses each feature once (three slots, a moving node
// with its pivot, a socket, a mirrored part, jitter from a named fork, a bevelled box, a cylinder and a
// dome; three clips with the four easings, and a motion). The kit's tests build it; the pipeline answers
// to `pnpm asset kit_sample` with it. It is not part of the game: no content names it.
import { bevelBox, box, cylinder, dome } from './kernel/primitives';
import { defineAsset } from './spec';

export const sample = defineAsset({
  id: 'kit_sample',
  category: 'structure',
  size: [0.64, 0.56, 0.5],
  slots: ['ruin', 'ancient_metal', 'glow_discovery'],
  // The lid turns on its hinge, at the back of the body's top; the seal's gem glows on the front.
  nodes: { lid: [0, 0.34, -0.21], gem: [0, 0.24, 0.21] },
  sockets: { relic: [0, 0.4, 0] },
  clips: {
    // A rattle: the lid lifts a little, then drops shut at once.
    idle: {
      lid: [
        { t: 0.6, rotate: [0, -0.08, 0] },
        { t: 0.7, rotate: [0, 0, 0], ease: 'step' },
      ],
    },
    // Up past open, and back (pitch < 0 lifts the front, +Z).
    open: { lid: [{ t: 1, rotate: [0, -1.9, 0], ease: 'out-back' }] },
    close: {
      lid: [
        { t: 0, rotate: [0, -1.9, 0] },
        { t: 1, rotate: [0, 0, 0], ease: 'bounce' },
      ],
    },
  },
  motion: { gem: { kind: 'pulse', period: 1.5, amount: 0.15 } },
  build({ m, rng }) {
    // The body, its stones a little worn: x and z only, so it still rests on the floor.
    m.part(
      bevelBox([0.6, 0.34, 0.42], 0.03).translate([0, 0.17, 0]).jitter(rng.fork('wear'), [0.006, 0, 0.006]),
      { slot: 'ruin' },
    );
    // The lid: a six-sided drum along x, half sunk into the body.
    m.part(
      cylinder(0.21, 0.21, 0.62, 6)
        .rotate(0, 0, -Math.PI / 2)
        .translate([-0.31, 0.34, 0]),
      { slot: 'ruin', node: 'lid' },
    );
    // Two metal bands: one modelled, the other its mirror.
    m.part(box([0.04, 0.36, 0.44]).translate([0.2, 0.18, 0]).symmetric('x'), { slot: 'ancient_metal' });
    // The seal's gem, facing the front (+Z).
    m.part(
      dome(0.05, { height: 0.04 })
        .rotate(0, Math.PI / 2)
        .translate([0, 0.24, 0.21]),
      { slot: 'glow_discovery', node: 'gem' },
    );
  },
});
