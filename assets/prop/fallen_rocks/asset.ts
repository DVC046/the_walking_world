// The fallen rocks, simple (docs/game/compendium/ashen-marches.md#fallen-rocks, card M3.B2): the "Now" of its entry,
// the siege's obstacle (docs/game/10-journey.md#the-siege) across the road of an `obstacle` module. Three big faceted
// boulders side by side, the biggest in the middle, ash drifted against their feet. Each boulder is a node on its
// foot, `piece_1` (west), `piece_2` (east), `piece_3` (the big middle one), in the order they break.
//
// `break`: the siege's three stages, a third of the clip each (the client holds it at the siege's progress, M3.C3):
// in stage k, piece_k jolts as it cracks, then tips over and sinks into the ash as rubble. Length across x, front +Z.
import { defineAsset, lathe, type PolyMesh, type Vec3 } from '@ww/assetkit';

/** A boulder's foot, radius and height. */
const PIECES = {
  piece_1: { at: [-1.78, 0, -0.1] as Vec3, r: 1.15, h: 1.9 },
  piece_2: { at: [1.92, 0, 0.15] as Vec3, r: 1, h: 1.6 },
  piece_3: { at: [0.1, 0, 0] as Vec3, r: 1.42, h: 2.4 },
};
type Piece = keyof typeof PIECES;

/** Where each falls: away from the middle, tipping over, low in the ash. */
const FALLEN: Record<Piece, { translate: Vec3; rotate: Vec3 }> = {
  piece_1: { translate: [-0.5, -0.8, 0.3], rotate: [0.4, 0.5, 0.6] },
  piece_2: { translate: [0.5, -0.7, -0.2], rotate: [-0.5, -0.4, -0.7] },
  piece_3: { translate: [0, -1.1, 0.4], rotate: [0.3, 0.7, 0.2] },
};

/** Piece k (1 to 3): at rest until its stage, a jolt as it cracks, then fallen to rubble for the rest of the clip. */
function stage(piece: Piece, k: number) {
  const [from, to] = [(k - 1) / 3, k / 3];
  const rest = { translate: [0, 0, 0] as Vec3, rotate: [0, 0, 0] as Vec3, scale: 1 };
  const jolt = { translate: [0, 0.08, 0] as Vec3, rotate: [0, 0, 0.06] as Vec3, scale: 1 };
  const fallen = { ...FALLEN[piece], scale: 0.55 };
  return [
    ...(from > 0 ? [{ t: 0, ...rest }] : []),
    { t: from, ...rest },
    { t: from + 0.1, ...jolt },
    { t: to, ...fallen, ease: 'bounce' as const },
    ...(to < 1 ? [{ t: 1, ...fallen }] : []),
  ];
}

export default defineAsset({
  id: 'fallen_rocks',
  category: 'prop',
  size: [6, 2.5, 3],
  slots: ['cliff', 'ash'],
  nodes: { piece_1: PIECES.piece_1.at, piece_2: PIECES.piece_2.at, piece_3: PIECES.piece_3.at },
  clips: {
    break: { piece_1: stage('piece_1', 1), piece_2: stage('piece_2', 2), piece_3: stage('piece_3', 3) },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');
    // A boulder: a lathe of six facets, wide low, narrowing to a blunt top; turned so its facets face every way.
    const boulder = ({ at, r, h }: (typeof PIECES)[Piece], yaw: number): PolyMesh =>
      lathe(
        [
          [r * 0.8, 0],
          [r, h * 0.35],
          [r * 0.78, h * 0.78],
          [r * 0.3, h],
        ],
        { segments: 6 },
      )
        .jitter(wear, [0.05, 0.03, 0.05])
        .ground()
        .rotate(yaw)
        .translate(at);
    (Object.keys(PIECES) as Piece[]).forEach((piece, i) => {
      m.part(boulder(PIECES[piece], 0.4 + i * 0.7), { slot: 'cliff', node: piece });
    });
    // Ash drifted against their feet, front and back.
    for (const [x, z, r] of [
      [-0.85, 0.75, 0.7],
      [1.1, -0.8, 0.65],
      [2.55, 0.85, 0.42],
      [-2.4, -0.8, 0.5],
    ] as const)
      m.part(
        lathe(
          [
            [r, 0],
            [r * 0.55, 0.22],
            [0, 0.3],
          ],
          { segments: 6 },
        ).translate([x, 0, z]),
        { slot: 'ash' },
      );
  },
});
