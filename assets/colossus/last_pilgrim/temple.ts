// The ruined temple on the Last Pilgrim's back (docs/game/compendium/colossus.md#the-last-pilgrim), from code onto the
// imported body: a stepped floor let into the moss, two rows of columns, what is left of their beams and of a gable.
// Straight, thick and closed: it stands nearest the game's camera of anything. Its courses are the client's
// (rendering/materials/masonry.ts). It rides the body, rigid.
import { bevelBox, lathe, type Parts, type PolyMesh, prism, type Vec3 } from '@ww/assetkit';
import type { Rng } from '@ww/shared';

/** The floor's top, and the top of a whole column's capital. */
const FLOOR = 9.86;
const CAPITAL = 11.42;
const FRONT = 0.2;
const REAR = -1.02;

export function temple(m: Parts, rng: Rng): void {
  const wear = rng.fork('wear');
  const put = (mesh: PolyMesh) => m.part(mesh, { slot: 'ruin', node: 'body' });
  const block = (size: Vec3, at: Vec3, turn: Vec3 = [0, 0, 0]) =>
    put(
      bevelBox(size, 0.05)
        .jitter(wear, 0.02)
        .rotate(...turn)
        .translate(at),
    );

  // The floor in three slabs, each settled its own way, a step before them; the last broken off short.
  block([2.5, 0.62, 1.95], [-2.15, FLOOR - 0.31, -0.42], [0.01, 0.015, -0.02]);
  block([2.1, 0.6, 1.9], [0.12, FLOOR - 0.3, -0.38], [-0.01, 0, 0.01]);
  block([1.35, 0.5, 1.5], [1.86, FLOOR - 0.31, -0.2], [0.05, 0.03, 0.05]);
  block([4.4, 0.4, 0.5], [-0.9, FLOOR - 0.42, 0.72], [0, 0.03, 0]);

  // A column: a square foot, a ringed base, a tapering shaft up to `top`, and its capital when it is whole.
  const column = (x: number, z: number, top: number, lean: Vec3 = [0, 0, 0]) => {
    const whole = top >= CAPITAL;
    const shaft = whole ? CAPITAL - 0.26 : top;
    block([0.66, 0.16, 0.66], [x, FLOOR + 0.08, z]);
    const h = shaft - FLOOR - 0.16;
    put(
      lathe(
        [
          [0.3, 0],
          [0.3, 0.09],
          [0.235, 0.15],
          [0.225, h * 0.5],
          [0.195, h],
          ...(whole ? ([[0.27, h + 0.1]] as [number, number][]) : []),
        ],
        { segments: 9 },
      )
        .jitter(wear, whole ? 0.008 : 0.03)
        .rotate(...lean)
        .translate([x, FLOOR + 0.16, z]),
    );
    if (whole) block([0.62, 0.17, 0.62], [x, CAPITAL - 0.085, z]);
  };
  column(-2.95, FRONT, CAPITAL);
  column(-1.75, FRONT, CAPITAL);
  column(-0.55, FRONT, CAPITAL);
  column(0.7, FRONT, FLOOR + 0.95);
  column(1.9, FRONT, CAPITAL, [0, 0.02, -0.03]);
  column(-2.95, REAR, CAPITAL);
  column(-1.75, REAR, FLOOR + 1.1);
  column(0.55, REAR, FLOOR + 0.5);

  // What the columns still carry: a beam over the front three, one back over the corner, a piece on the lone one.
  const beam = CAPITAL + 0.17;
  block([2.95, 0.34, 0.5], [-1.72, beam, FRONT]);
  block([0.5, 0.34, 1.0], [-2.95, beam, REAR + 0.22]);
  block([0.8, 0.3, 0.46], [1.98, beam - 0.02, FRONT], [0.05, 0, -0.06]);
  // The gable's low end over them, broken where it climbed to its ridge.
  put(
    prism(
      [
        [-3.3, 0],
        [-0.95, 0],
        [-1.05, 0.2],
        [-1.38, 0.24],
        [-1.5, 0.31],
        [-3.3, 0.06],
      ],
      0.42,
    )
      .map(([x, h, y]) => [x, CAPITAL + 0.34 + y, FRONT + 0.21 - h])
      .jitter(wear, 0.008),
  );
  // Fallen: a drum of a shaft, a piece of the beam.
  put(
    lathe(
      [
        [0.21, 0],
        [0.22, 0.62],
      ],
      { segments: 9 },
    )
      .rotate(0.5, 0, Math.PI / 2)
      .translate([0.1, FLOOR + 0.2, -0.35]),
  );
  block([0.62, 0.32, 0.4], [1.35, FLOOR + 0.14, -0.55], [0.7, 0.1, 0.12]);
}
