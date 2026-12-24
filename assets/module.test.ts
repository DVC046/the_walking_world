// One module of the Ashen Marches built from the ground kit (card M0.B5): every cell of
// `marches_road_a` drawn by its legend (docs/game/06-maps.md#the-legend) with the kit's pieces, the
// Wayfarer on the road with the blade on `hand_r`. The test holds the pieces to meeting without a gap,
// from above and from the game's angle, and draws the picture to `.build/sheets/module_marches_road_a.png`
// for review, with the Wayfarer alone at 48 px.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type BuiltAsset, buildAsset, rotate, socketRotation, type Vec3 } from '@ww/assetkit';
import {
  Camera,
  discoverAssets,
  drawSolid,
  drawText,
  encodePng,
  Frame,
  Image,
  loadAsset,
  loadSheetLooks,
  pipelinePaths,
  REPO,
  renderView,
  shadeOf,
  type Tri,
  trianglesOf,
  VIEWS,
} from '@ww/pipeline';
import { Rng } from '@ww/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { SURFACE } from './lib/ground';

const MODULE = 'marches_road_a';
const SIZE = 24;
const paths = pipelinePaths();
const cells: string[] = JSON.parse(
  readFileSync(join(REPO, 'packages', 'game-data', 'data', 'modules', `${MODULE}.json`), 'utf8'),
).cells;

const built: Record<string, BuiltAsset> = {};
beforeAll(async () => {
  const { sources } = discoverAssets(paths.assets);
  for (const id of [
    'ash_ground',
    'stone_path',
    'cliff',
    'ruin_wall',
    'dead_tree',
    'wayfarer',
    'wayfarers_blade',
  ]) {
    const source = sources.find((s) => s.id === id);
    if (!source) throw new Error(`no asset ${id}`);
    built[id] = buildAsset(await loadAsset(source));
  }
});

/** One look of an asset, turned by `yaw` and set at `at`. */
function place(id: string, at: Vec3, variant = 0, yaw = 0): Tri[] {
  const asset = built[id];
  if (!asset) throw new Error(`${id} is not built`);
  return trianglesOf(asset.variants[variant] ?? asset.nodes).map((tri) => {
    const p = tri.p.map((v) => {
      const r = rotate(v, yaw);
      return [r[0] + at[0], r[1] + at[1], r[2] + at[2]];
    }) as Tri['p'];
    return { ...tri, p, normal: rotate(tri.normal, yaw) };
  });
}

/** A quaternion [x, y, z, w] applied to a vector. */
function turn([x, y, z, w]: [number, number, number, number], v: Vec3): Vec3 {
  const t: Vec3 = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  return [
    v[0] + w * t[0] + (y * t[2] - z * t[1]),
    v[1] + w * t[1] + (z * t[0] - x * t[2]),
    v[2] + w * t[2] + (x * t[1] - y * t[0]),
  ];
}

/** The blade on the Wayfarer's `hand_r`, the Wayfarer standing at `at`. */
function armed(at: Vec3): Tri[] {
  const socket = built.wayfarer?.info.sockets.hand_r;
  if (!socket) throw new Error('the Wayfarer has no hand_r');
  const q = socketRotation(socket.dir);
  const blade = place('wayfarers_blade', [0, 0, 0]).map((tri) => ({
    ...tri,
    p: tri.p.map((v) => {
      const r = turn(q, v);
      return [r[0] + socket.at[0] + at[0], r[1] + socket.at[1] + at[1], r[2] + socket.at[2] + at[2]];
    }) as Tri['p'],
    normal: turn(q, tri.normal),
  }));
  return [...place('wayfarer', at), ...blade];
}

/** Where cell (column i, row j) has its centre; the tiles stand SURFACE low, so the ground is y = 0. */
const centre = (i: number, j: number, y = 0): Vec3 => [i - SIZE / 2 + 0.5, y, j - SIZE / 2 + 0.5];
const cell = (i: number, j: number) => cells[j]?.[i] ?? '#';

/** The module as the legend draws it: ground under everything open, a wall per run of ruin cells. */
function moduleScene(): Tri[] {
  const rng = new Rng(`sheet/${MODULE}`);
  const tris: Tri[] = [];
  const variant = (id: string) => rng.int(0, (built[id]?.variants.length ?? 1) - 1);
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const c = cell(i, j);
      const at = centre(i, j, -SURFACE);
      if (c === '#') tris.push(...place('cliff', at, variant('cliff'), rng.int(0, 3) * (Math.PI / 2)));
      else if (c === '=') tris.push(...place('stone_path', at, variant('stone_path')));
      else tris.push(...place('ash_ground', at, variant('ash_ground'), rng.int(0, 3) * (Math.PI / 2)));
      if (c === 'w') {
        // A wall along a pair of ruin cells, across a single one; the pair's second cell is skipped.
        if (cell(i - 1, j) === 'w' || cell(i, j - 1) === 'w') continue;
        const along = cell(i + 1, j) === 'w' ? 'x' : cell(i, j + 1) === 'w' ? 'z' : null;
        const [x, , z] = centre(i, j);
        if (along === 'x') tris.push(...place('ruin_wall', [x + 0.5, 0, z]));
        else if (along === 'z') tris.push(...place('ruin_wall', [x, 0, z + 0.5], 0, Math.PI / 2));
        else tris.push(...place('ruin_wall', [x, 0, z], 0, Math.PI / 2));
      }
      if (c === '.' && rng.chance(0.03)) tris.push(...place('dead_tree', centre(i, j)));
    }
  tris.push(...armed(centre(12, 14)));
  return tris;
}

/** The pixels inside the module's ground (its square at y = 0, a hair inside) that nothing covers. */
function gaps(frame: Frame): number {
  const inner = SIZE / 2 - 0.05;
  const corners = [
    [-inner, 0, -inner],
    [inner, 0, -inner],
    [inner, 0, inner],
    [-inner, 0, inner],
  ].map((p) => frame.cam.project(p as Vec3));
  const side = (a: Vec3, b: Vec3, x: number, y: number) =>
    (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  let open = 0;
  for (let y = 0; y < frame.cam.height; y++)
    for (let x = 0; x < frame.cam.width; x++) {
      const s = corners.map((a, k) => side(a, corners[(k + 1) % 4] as Vec3, x + 0.5, y + 0.5));
      const inside = s.every((v) => v > 0) || s.every((v) => v < 0);
      if (inside && frame.depth[y * frame.cam.width + x] === Infinity) open++;
    }
  return open;
}

describe(`the module ${MODULE} built from the ground kit`, () => {
  it('meets at every tile edge: a ground tile is flat at SURFACE along its edges, in every variant', () => {
    for (const id of ['ash_ground', 'stone_path']) {
      const asset = built[id] as BuiltAsset;
      for (const nodes of asset.variants)
        for (const { meshes } of nodes)
          for (const { slot, mesh } of meshes) {
            if (slot !== 'ash') continue;
            for (let k = 0; k < mesh.positions.length; k += 3) {
              const [x, y, z] = [mesh.positions[k], mesh.positions[k + 1], mesh.positions[k + 2]] as Vec3;
              const onEdge = Math.abs(Math.abs(x) - 0.5) < 1e-6 || Math.abs(Math.abs(z) - 0.5) < 1e-6;
              if (onEdge)
                expect(
                  [0, SURFACE].some((h) => Math.abs(y - h) < 1e-6),
                  `${id} at ${x}, ${y}, ${z}`,
                ).toBe(true);
            }
          }
    }
  });

  it('has no gaps from above or from the game angle, and draws its sheet', async () => {
    const tris = moduleScene();
    const looks = await loadSheetLooks();
    const top = new Frame(new Camera(VIEWS.top, [0, 0, 0], SIZE / 2, 480, 480), looks.ui.panel);
    drawSolid(top, tris, (tri) => shadeOf(tri, looks));
    const game = new Frame(new Camera(VIEWS.game, [0, 0, 0], SIZE * 0.66, 1600, 1600), looks.ui.panel);
    drawSolid(game, tris, (tri) => shadeOf(tri, looks));
    expect(gaps(top)).toBe(0);
    expect(gaps(game)).toBe(0);

    // The sheet: the game view, the top view, the Wayfarer alone at 48 px (and four times as large).
    const view = game.img.downsample(2);
    const alone = renderView(built.wayfarer as BuiltAsset, VIEWS.game, 48, looks, 'solid', false);
    const sheet = new Image(view.width + 500, view.height + 40, looks.ui.panel);
    drawText(sheet, 12, 12, `module ${MODULE}: ${tris.length} triangles`, looks.ui.text, 2);
    sheet.blit(view, 0, 40);
    sheet.blit(top.img, view.width + 10, 40);
    drawText(sheet, view.width + 10, 540, 'the wayfarer at 48 px, and x4', looks.ui.label, 2);
    sheet.blit(alone, view.width + 10, 570);
    const big = new Image(192, 192);
    for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) big.set(x, y, alone.get(x >> 2, y >> 2));
    sheet.blit(big, view.width + 80, 570);
    mkdirSync(paths.sheets, { recursive: true });
    writeFileSync(join(paths.sheets, `module_${MODULE}.png`), encodePng(sheet));
  }, 120_000);
});
