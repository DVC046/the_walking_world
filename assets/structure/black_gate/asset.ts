// The Black Gate (docs/game/compendium/ashen-marches.md#the-black-gate, cards M3.B2, M5), the end of the Ashen Marches:
// two battered towers of dark cut stone, buttressed at their corners, with a string course, slits and a battlement at
// 14 m, and between them a gate of two stone slabs 10 m high, each framed and studded in bronze. Across the seam the
// Keepers' seal: a broken ring of teal about a line that runs from the threshold to the top; the Hollow's violet cracks
// spread over it. No lintel: the opening is 8.8 m wide and open to the sky, for the colossus (7 m wide, 14 m high) to
// walk through. The courses are the client's (rendering/materials/masonry.ts).
//
// Origin at the centre of the threshold, front +Z: the client turns it to face the colossus's approach (the south),
// standing across the route at its gate module's `X` row. `open`: the slabs swing back on their outer edges, away from
// the front, and the threshold's teal line shows between them.
import { box, defineAsset, type PolyMesh, prism, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';

/** A box narrowing to `k` of its foot at its top. */
const battered = (size: Vec3, k: number): PolyMesh =>
  box(size).map(([x, y, z]) => (y > 0 ? [x * k, y, z * k] : [x, y, z]));

/** Nothing past the declared box, however worn. */
const held = (mesh: PolyMesh): PolyMesh =>
  mesh.map(([x, y, z]) => [Math.min(8, Math.max(-8, x)), y, Math.min(2, Math.max(-2, z))]);

/** A slab's width, height, thickness; the hinge on its outer edge, where it swings back. */
const SLAB = { w: 4.45, h: 10, d: 0.7 };
const HINGE_L: Vec3 = [-SLAB.w, 0.15, 0];
const HINGE_R: Vec3 = [SLAB.w, 0.15, 0];

const shut = { rotate: [0, 0, 0] as Vec3 };
/** Swung back 85°: yaw +½π takes the left slab's inner edge to −z, −½π the right one's. */
const swungL = { rotate: [1.48, 0, 0] as Vec3 };
const swungR = { rotate: [-1.48, 0, 0] as Vec3 };
/** A first shudder as the seal gives. */
const giveL = { rotate: [0.04, 0, 0] as Vec3 };
const giveR = { rotate: [-0.04, 0, 0] as Vec3 };

export default defineAsset({
  id: 'black_gate',
  category: 'structure',
  size: [16, 14, 4],
  slots: ['ruin_dark', 'ancient_metal', 'glow_hollow', 'glow_ancient'],
  nodes: { door_l: HINGE_L, door_r: HINGE_R },
  clips: {
    open: {
      door_l: [
        { t: 0, ...shut },
        { t: 0.12, ...giveL },
        { t: 0.2, ...shut },
        { t: 0.9, ...swungL },
        { t: 1, ...swungL },
      ],
      door_r: [
        { t: 0, ...shut },
        { t: 0.12, ...giveR },
        { t: 0.2, ...shut },
        { t: 0.9, ...swungR },
        { t: 1, ...swungR },
      ],
    },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');
    type Door = 'door_l' | 'door_r';
    const stone = (poly: PolyMesh, node?: Door) =>
      m.part(held(poly.jitter(wear, [0.025, 0, 0.025])), { slot: 'ruin_dark', ...(node ? { node } : {}) });
    const bronze = (size: Vec3, at: Vec3, node?: Door) =>
      m.part(box(size).translate(at), { slot: 'ancient_metal', ...(node ? { node } : {}) });
    /** A line of light from one point to the next on a wall's face, each length a thin bar. */
    const line = (
      slot: 'glow_ancient' | 'glow_hollow',
      points: readonly (readonly [number, number])[],
      z: number,
      wide: number,
      node?: Door,
    ) => {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i] as readonly [number, number], points[i + 1] as readonly [number, number]];
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const len = Math.hypot(dx, dy);
        // A cracked line thins as it runs; the Keepers' keeps its width.
        const end = slot === 'glow_hollow' ? 0.72 ** i : 1;
        const [nx, ny] = [(-dy / len) * wide * 0.3 * end, (dx / len) * wide * 0.3 * end];
        // A ridge: two faces that catch the eye from either side.
        const bar = prism(
          [
            [-1, 0],
            [0, 1],
            [1, 0],
          ],
          1,
        ).map(([across, along, rise]) => [
          a[0] + dx * along + nx * across,
          a[1] + dy * along + ny * across,
          z - 0.03 + rise * 0.06,
        ]);
        m.part(bar, { slot, ...(node ? { node } : {}) });
      }
    };

    // The threshold between the towers, and the teal line on it, under the slabs.
    stone(box([8.8, 0.15, 3.2]).translate([0, 0.075, 0]));
    m.part(box([8.6, 0.05, 0.22]).translate([0, 0.17, 0]), { slot: 'glow_ancient' });

    for (const s of [-1, 1]) {
      const x = 6.2 * s;
      // The tower: a wide foot in two steps, the shaft drawing in, the storey over its string course.
      stone(box([3.56, 0.8, 3.96]).translate([x, 0.4, 0]));
      stone(battered([3.36, 0.7, 3.7], 0.94).translate([x, 1.15, 0]));
      stone(battered([3.1, 8.6, 3.3], 0.9).translate([x, 5.8, 0]));
      stone(box([3.2, 0.42, 3.36]).translate([x, 10.2, 0]));
      stone(box([2.86, 2.1, 3.0]).translate([x, 11.45, 0]));
      stone(box([3.5, 0.45, 3.7]).translate([x, 12.7, 0]));
      // The battlement, a stone lost from one tower's.
      for (const [mx, mz, h] of [
        [-1.43, 1.53, 1.07],
        [0, 1.53, 1.07],
        [1.43, 1.53, s > 0 ? 0.45 : 1.07],
        [-1.43, -1.53, 1.07],
        [0, -1.53, s < 0 ? 0.6 : 1.07],
        [1.43, -1.53, 1.07],
        [-1.43, 0, 1.07],
        [1.43, 0, 1.07],
      ] as const)
        stone(box([0.62, h, 0.62]).translate([x + mx, 12.92 + h / 2, mz]));
      // Buttresses at the front's corners, each stepping back twice.
      for (const c of [-1, 1]) {
        stone(battered([0.62, 5.4, 0.9], 0.86).translate([x + c * 1.28, 2.9, 1.5]));
        stone(battered([0.5, 3, 0.56], 0.8).translate([x + c * 1.22, 7, 1.42]));
      }
      // Slits with light far inside, and the Keepers' marks on the jamb that faces the way.
      for (const y of [6.3, 8.4])
        m.part(box([0.16, 0.9, 0.05]).translate([x, y, 1.56]), { slot: 'glow_ancient' });
      for (const y of [2.8, 4.8]) {
        m.part(box([0.06, 0.62, 0.09]).translate([x - 1.56 * s, y, 1.0]), { slot: 'glow_ancient' });
        m.part(box([0.06, 0.09, 0.34]).translate([x - 1.56 * s, y + 0.16, 1.0]), { slot: 'glow_ancient' });
      }
      // The Hollow climbing the tower's front from its foot.
      line(
        'glow_hollow',
        [
          [x + 0.5 * s, 1.5],
          [x + 0.2 * s, 2.5],
          [x + 0.55 * s, 3.3],
          [x + 0.25 * s, 4.5],
          [x + 0.42 * s, 5.2],
        ],
        1.66,
        0.14,
      );
      bronze([3.0, 0.16, 0.1], [x, 9.7, 1.56]);
    }

    for (const [s, node] of [
      [-1, 'door_l'],
      [1, 'door_r'],
    ] as const) {
      const cx = (s * SLAB.w) / 2;
      const front = SLAB.d / 2;
      stone(box([SLAB.w, SLAB.h, SLAB.d]).translate([cx, 0.15 + SLAB.h / 2, 0]), node);
      // Its frame: two stiles and four rails of bronze, a stud where they cross.
      for (const x of [0.3, SLAB.w - 0.25])
        bronze([0.34, SLAB.h, SLAB.d + 0.1], [x * s, 0.15 + SLAB.h / 2, 0], node);
      for (const y of [0.4, 3.1, 7.3, 9.9]) {
        bronze([SLAB.w, 0.36, SLAB.d + 0.16], [cx, y, 0], node);
        if (y > 1 && y < 9)
          for (const x of [0.3, 1.5, 2.9, SLAB.w - 0.25])
            m.part(box([0.26, 0.26, 0.2]).translate([x * s, y, front + 0.12]), {
              slot: 'ancient_metal',
              node,
            });
      }
      // The seal: half a ring each side of the seam, a smaller one within, the line between.
      const half = (r: number, from: number, to: number, n: number) =>
        Array.from({ length: n + 1 }, (_, i): [number, number] => {
          const a = from + ((to - from) * i) / n;
          return [s * r * dsin(a), 5.2 + r * dcos(a)];
        });
      line('glow_ancient', half(1.75, 0.12, 1.3, 4), front + 0.05, 0.13, node);
      line('glow_ancient', half(1.75, 1.75, 3.0, 4), front + 0.05, 0.13, node);
      line('glow_ancient', half(0.95, 0.3, 2.84, 4), front + 0.05, 0.1, node);
      m.part(box([0.045, 8.6, 0.05]).translate([0.055 * s, 5.1, front + 0.14]), {
        slot: 'glow_ancient',
        node,
      });
      // The Hollow's cracks over it, from the seam out.
      const out = (p: readonly (readonly [number, number])[]) =>
        p.map(([x, y]): [number, number] => [x * s, y]);
      line(
        'glow_hollow',
        out([
          [0.5, 7.0],
          [1.2, 7.9],
          [1.7, 7.7],
          [2.6, 8.9],
          [3.3, 9.3],
        ]),
        front + 0.07,
        0.17,
        node,
      );
      line(
        'glow_hollow',
        out([
          [1.7, 7.7],
          [2.4, 7.0],
          [3.5, 6.6],
        ]),
        front + 0.07,
        0.12,
        node,
      );
      line(
        'glow_hollow',
        out([
          [0.5, 3.6],
          [1.3, 2.7],
          [1.9, 2.8],
          [2.7, 1.6],
          [3.4, 1.2],
        ]),
        front + 0.07,
        0.17,
        node,
      );
      line(
        'glow_hollow',
        out([
          [1.9, 2.8],
          [2.9, 3.5],
          [3.7, 3.4],
        ]),
        front + 0.07,
        0.11,
        node,
      );
    }
  },
});
