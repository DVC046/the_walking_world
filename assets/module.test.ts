// One module of the Ashen Marches built from the ground kit (card M0.B5): every cell of
// `marches_road_a` drawn by its legend (docs/game/06-maps.md#the-legend) with the kit's pieces, the
// Wayfarer on the road with the blade on `hand_r`. The test holds the pieces to meeting without a gap,
// from above and from the game's angle, and draws the picture to `.build/sheets/module_marches_road_a.png`
// for review, with the Wayfarer alone at 48 px. Then the Broken Causeway's slots (card M1.B2) laid twice side by
// side, from the first and the second module of each role, to `.build/sheets/causeway.png`; the Hollow Ravine's
// sample and its modules close (card M2.B3) to `.build/sheets/ravine.png`. The maps under their skies, each
// with its landmark on its anchors (card M3.B3), to `.build/sheets/maps.png`. The Black Gate seen from its arena, the
// colossus standing there, in each gate module (card M3.B2), to `.build/sheets/black_gate_arena.png`.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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
const MODULES_DIR = join(REPO, 'packages', 'game-data', 'data', 'modules');
const MODULES: { id: string; role: string; cells: string[] }[] = readdirSync(MODULES_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(MODULES_DIR, f), 'utf8')));
const cells = MODULES.find((m) => m.id === MODULE)?.cells ?? [];
/** The Broken Causeway's slots, south to north (docs/game/06-maps.md#maps). */
const CAUSEWAY = ['start', 'road', 'road', 'narrows', 'road', 'bend', 'arena', 'road'];

const built: Record<string, BuiltAsset> = {};
beforeAll(async () => {
  const { sources } = discoverAssets(paths.assets);
  for (const id of [
    'ash_ground',
    'stone_path',
    'cliff',
    'ruin_wall',
    'broken_pillar',
    'dead_tree',
    'fallen_statue',
    'broken_aqueduct',
    'black_gate',
    'last_pilgrim',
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

/**
 * A module's pieces by the legend, as the client lays them (apps/client/src/rendering/map/pieces.ts), cell (i, j)
 * centred at `at(i, j)`: ground under everything open, a wall with the east or the next row's ruin cell while that
 * one is free, else a broken pillar alone, a dead tree on a tree.
 */
function modulePieces(
  rows: readonly string[],
  at: (i: number, j: number, y?: number) => Vec3,
  rng: Rng,
): Tri[] {
  const tris: Tri[] = [];
  const quarter = () => rng.int(0, 3) * (Math.PI / 2);
  const variant = (id: string) => rng.int(0, (built[id]?.variants.length ?? 1) - 1);
  const cell = (i: number, j: number) => rows[j]?.[i] ?? '#';
  const walled = new Set<string>();
  const free = (i: number, j: number) => cell(i, j) === 'w' && !walled.has(`${i},${j}`);
  const between = (p: Vec3, q: Vec3): Vec3 => [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const c = cell(i, j);
      const ground = at(i, j, -SURFACE);
      if (c === '#') tris.push(...place('cliff', ground, variant('cliff'), quarter()));
      else if (c === '=') tris.push(...place('stone_path', ground, variant('stone_path')));
      else tris.push(...place('ash_ground', ground, variant('ash_ground'), quarter()));
      if (free(i, j)) {
        walled.add(`${i},${j}`);
        const mate = free(i + 1, j) ? ([i + 1, j] as const) : free(i, j + 1) ? ([i, j + 1] as const) : null;
        if (mate) {
          walled.add(`${mate[0]},${mate[1]}`);
          const [p, q] = [at(i, j), at(mate[0], mate[1])];
          tris.push(...place('ruin_wall', between(p, q), 0, Math.abs(p[0] - q[0]) > 0.5 ? 0 : Math.PI / 2));
        } else tris.push(...place('broken_pillar', at(i, j), 0, quarter()));
      }
      if (c === 't') tris.push(...place('dead_tree', at(i, j), 0, quarter()));
    }
  return tris;
}

/** The module with the Wayfarer on its road. */
function moduleScene(): Tri[] {
  return [...modulePieces(cells, centre, new Rng(`sheet/${MODULE}`)), ...armed(centre(12, 14))];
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

describe("the Broken Causeway's modules", () => {
  it('has two modules of every road role, and draws the causeway from the game angle', async () => {
    const byRole = (role: string) => MODULES.filter((m) => m.role === role);
    for (const role of ['start', 'road', 'narrows', 'bend'])
      expect(byRole(role).length).toBeGreaterThanOrEqual(2);
    const looks = await loadSheetLooks();
    // The client's camera looks from the south-west: yaw 225 in these terms, the eye towards -x -z, so +x is
    // screen-left. World units, x east, z north.
    const view = { ...VIEWS.game, yaw: 225, label: 'game angle' };
    const render = (tris: Tri[], target: Vec3, radius: number, w: number, h: number) => {
      const frame = new Frame(new Camera(view, target, radius, w, h), looks.ui.panel);
      drawSolid(frame, tris, (tri) => shadeOf(tri, looks));
      return frame.img.downsample(2);
    };
    const lay = (m: { id: string; cells: string[] }, x0: number, z0: number) =>
      modulePieces(
        m.cells,
        (i, j, y = 0) => [x0 + i + 0.5, y, z0 + SIZE - 1 - j + 0.5],
        new Rng(`sheet/causeway/${m.id}/${x0}/${z0}`),
      );
    // The causeway twice: from the first module of each role (the sample map's) on the left, the second on the right.
    const tris: Tri[] = [];
    const names: string[][] = [[], []];
    for (const strip of [0, 1])
      CAUSEWAY.forEach((role, k) => {
        const m = byRole(role)[strip] ?? byRole(role)[0];
        if (!m) throw new Error(`no ${role} module`);
        names[strip]?.push(m.id.replace('marches_', ''));
        tris.push(...lay(m, -36 * strip, k * SIZE));
      });
    const length = CAUSEWAY.length * SIZE;
    const overview = render(tris, [-6, 0, length / 2], length * 0.36, 2800, 2000);
    // Each second module close, as the camera frames a fight.
    const seconds = ['start', 'road', 'narrows', 'bend'].flatMap((role) => byRole(role).slice(1, 2));
    const close = seconds.map((m) => render(lay(m, 0, 0), [SIZE / 2, 0, SIZE / 2], SIZE * 0.6, 1200, 1200));
    const sheet = new Image(overview.width + 1210, Math.max(overview.height, 1240) + 90, looks.ui.panel);
    drawText(
      sheet,
      12,
      12,
      `the broken causeway from the game angle: ${tris.length} triangles`,
      looks.ui.text,
      2,
    );
    names.forEach((n, i) => {
      drawText(sheet, 12, 40 + i * 22, `${i ? 'right' : 'left'}: ${n.join(' ')}`, looks.ui.label, 2);
    });
    sheet.blit(overview, 0, 90);
    close.forEach((img, i) => {
      const [x, y] = [overview.width + 10 + (i % 2) * 600, 90 + Math.floor(i / 2) * 620];
      drawText(sheet, x, y, seconds[i]?.id ?? '', looks.ui.label, 2);
      sheet.blit(img, x, y + 20);
    });
    mkdirSync(paths.sheets, { recursive: true });
    writeFileSync(join(paths.sheets, 'causeway.png'), encodePng(sheet));
  }, 240_000);
});

/** The Hollow Ravine's slots, south to north (docs/game/06-maps.md#maps), and its sample's modules (card M2.B3). */
const RAVINE = ['start', 'road', 'narrows', 'obstacle', 'road', 'arena', 'road', 'narrows', 'road'];
const RAVINE_MODULES: Record<string, string> = {
  start: 'marches_start_b',
  road: 'marches_road_c',
  narrows: 'marches_narrows_a',
  obstacle: 'marches_obstacle_a',
  arena: 'marches_arena_b',
};
const RAVINE_CLOSE = [
  'marches_road_c',
  'marches_bend_c',
  'marches_obstacle_a',
  'marches_obstacle_b',
  'marches_arena_b',
  'marches_pocket_b',
  'marches_clearing_b',
  'marches_canyon_b',
];

describe("the Hollow Ravine's modules", () => {
  it('reads as a narrow canyon from the game angle, and draws the ravine to its sheet', async () => {
    const byId = (id: string) => {
      const m = MODULES.find((x) => x.id === id);
      if (!m) throw new Error(`no module ${id}`);
      return m;
    };
    const looks = await loadSheetLooks();
    const view = { ...VIEWS.game, yaw: 225, label: 'game angle' };
    const render = (tris: Tri[], target: Vec3, radius: number, w: number, h: number) => {
      const frame = new Frame(new Camera(view, target, radius, w, h), looks.ui.panel);
      drawSolid(frame, tris, (tri) => shadeOf(tri, looks));
      return frame.img.downsample(2);
    };
    const lay = (m: { id: string; cells: string[] }, x0: number, z0: number) =>
      modulePieces(
        m.cells,
        (i, j, y = 0) => [x0 + i + 0.5, y, z0 + SIZE - 1 - j + 0.5],
        new Rng(`sheet/ravine/${m.id}/${x0}/${z0}`),
      );
    const strip = RAVINE.map((role) => byId(RAVINE_MODULES[role] as string));
    // A canyon: the ravine's sample is open on under 60 % of its ground (the causeway's first modules: 67 %).
    const openShare = (ms: { cells: string[] }[]) =>
      ms.reduce((sum, m) => sum + m.cells.join('').replace(/[#wt]/g, '').length, 0) /
      (ms.length * SIZE * SIZE);
    expect(openShare(strip)).toBeLessThan(0.6);
    const tris = strip.flatMap((m, k) => lay(m, 0, k * SIZE));
    const length = RAVINE.length * SIZE;
    const overview = render(tris, [SIZE / 2, 0, length / 2], length * 0.34, 2400, 2000);
    const close = RAVINE_CLOSE.map((id) =>
      render(lay(byId(id), 0, 0), [SIZE / 2, 0, SIZE / 2], SIZE * 0.6, 1000, 1000),
    );
    const sheet = new Image(overview.width + 1010, Math.max(overview.height, 4 * 520) + 90, looks.ui.panel);
    drawText(
      sheet,
      12,
      12,
      `the hollow ravine from the game angle: ${tris.length} triangles`,
      looks.ui.text,
      2,
    );
    drawText(sheet, 12, 40, strip.map((m) => m.id.replace('marches_', '')).join(' '), looks.ui.label, 2);
    sheet.blit(overview, 0, 90);
    close.forEach((img, i) => {
      const [x, y] = [overview.width + 10 + (i % 2) * 500, 90 + Math.floor(i / 2) * 520];
      drawText(sheet, x, y, RAVINE_CLOSE[i] ?? '', looks.ui.label, 2);
      sheet.blit(img, x, y + 20);
    });
    mkdirSync(paths.sheets, { recursive: true });
    writeFileSync(join(paths.sheets, 'ravine.png'), encodePng(sheet));
  }, 240_000);
});

/** The maps (card M3.B3): their slots, sky and landmark from their data. */
const MAPS_DIR = join(REPO, 'packages', 'game-data', 'data', 'maps');
const MAPS: { id: string; slots: string[]; sky: string; landmark: string; landmarkSize: number[] }[] =
  readdirSync(MAPS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(MAPS_DIR, f), 'utf8')));
/** Each sky's haze and sun, read from the client's palette (their one home: apps/client/src/rendering/palette.ts). */
const PALETTE = readFileSync(join(REPO, 'apps', 'client', 'src', 'rendering', 'palette.ts'), 'utf8');
const colour = (name: string) => {
  const hex = PALETTE.match(new RegExp(`\\b${name}: 0x([0-9a-f]{6})`))?.[1];
  if (!hex) throw new Error(`no ${name} in the palette`);
  return Number.parseInt(hex, 16);
};
const SKY_COLOURS: Record<string, { haze: number; sun: number }> = {
  amber: { haze: colour('amberHaze'), sun: colour('amberSun') },
  dusk: { haze: colour('haze'), sun: colour('sun') },
  gate: { haze: colour('gateHaze'), sun: colour('gateSun') },
  ashfall: { haze: colour('ashfallHaze'), sun: colour('ashfallSun') },
  night: { haze: colour('nightHaze'), sun: colour('nightMoon') },
  dawn: { haze: colour('dawnHaze'), sun: colour('dawnSun') },
};
const mixRgb = (a: number, b: number, t: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
};
/** The Black Gate stands across the route (the road's middle, x = 12) at its `X` mark's row (card M3.B2). */
const gateAt = (at: (i: number, j: number, y?: number) => Vec3, j: number): Vec3 => at(SIZE / 2 - 0.5, j);

describe('the maps under their skies', () => {
  it('names a sky and a landmark of the kit for every map, and draws the maps to their sheet', async () => {
    expect(MAPS.map((m) => m.id)).toEqual([
      'broken_causeway',
      'cinder_wood',
      'hollow_ravine',
      'pale_drifts',
      'sunken_court',
      'the_black_gate',
    ]);
    // A sky each; each landmark is a model, and every map has a landmark anchor (its start's).
    expect(new Set(MAPS.map((m) => m.sky)).size).toBe(MAPS.length);
    for (const m of MAPS) expect(built[m.landmark], `${m.id}: ${m.landmark}`).toBeDefined();
    // Its footprint in the map's data (what worldgen blocks) is the model's size along x and z (card M3.A6).
    for (const m of MAPS) {
      const [x, , z] = built[m.landmark]?.info.size ?? [];
      expect(m.landmarkSize, `${m.id}: ${m.landmark}'s footprint`).toEqual([x, z]);
    }
    const looks = await loadSheetLooks();
    const view = { ...VIEWS.game, yaw: 225, label: 'game angle' };
    // The n-th map takes the n-th module of each role, round (a road's for a role with none): the causeway the
    // first ones, the ravine the second ones of its sample.
    const moduleFor = (role: string, n: number) => {
      const all = MODULES.filter((x) => x.role === role);
      const list = all.length ? all : MODULES.filter((x) => x.role === 'road');
      return list[n % list.length] as (typeof MODULES)[0];
    };
    const panels = MAPS.map((map, n) => {
      const { haze, sun } = SKY_COLOURS[map.sky] ?? { haze: 0, sun: 0xffffff };
      const strip = map.slots.map((role) => moduleFor(role, n));
      const at =
        (k: number) =>
        (i: number, j: number, y = 0) =>
          [i + 0.5, y, k * SIZE + SIZE - 1 - j + 0.5] as Vec3;
      const tris: Tri[] = [];
      const anchors: Vec3[] = [];
      strip.forEach((m, k) => {
        tris.push(...modulePieces(m.cells, at(k), new Rng(`sheet/maps/${map.id}/${k}`)));
        m.cells.forEach((row, j) => {
          [...row].forEach((c, i) => {
            if (c === 'L') anchors.push(at(k)(i, j));
            // The gate across the route at its row, facing the south (gateAt).
            if (c === 'X') tris.push(...place('black_gate', gateAt(at(k), j), 0, Math.PI));
          });
        });
      });
      expect(anchors.length, `${map.id} has a landmark anchor`).toBeGreaterThan(0);
      // The landmark on every anchor, its length along the route (north).
      for (const a of anchors) tris.push(...place(map.landmark, a, 0, Math.PI / 2));
      // The sky: the haze behind and in the distance (the fog), the sun's tint on what it lights.
      const render = (target: Vec3, radius: number, w: number, h: number, fog: number) => {
        const frame = new Frame(new Camera(view, target, radius, w, h), haze);
        drawSolid(frame, tris, (tri) => {
          const c = tri.p.reduce((s, p) => [s[0] + p[0] / 3, s[1] + p[2] / 3], [0, 0]);
          const far = Math.hypot(c[0] - target[0], c[1] - target[2]);
          const lit = mixRgb(shadeOf(tri, looks), sun, 0.3);
          return mixRgb(lit, haze, Math.min(0.8, 0.15 + Math.max(0, (far - fog * 0.3) / fog)));
        });
        return frame.img.downsample(2);
      };
      const length = map.slots.length * SIZE;
      const overview = render([SIZE / 2, 0, length / 2], length * 0.36, 1400, 2000, length * 0.6);
      const first = anchors[0] as Vec3;
      const close = render([first[0], 0, first[2] + 4], SIZE * 0.7, 1000, 1000, 40);
      return { map, overview, close, tris: tris.length, anchors: anchors.length };
    });
    const width = panels.reduce((w, p) => w + p.overview.width + 10, 0);
    const sheet = new Image(width, 90 + 1000 + 30 + 500, looks.ui.panel);
    drawText(sheet, 12, 12, 'the maps under their skies, from the game angle', looks.ui.text, 2);
    let x = 0;
    for (const p of panels) {
      drawText(sheet, x + 8, 44, `${p.map.id}: ${p.map.sky} sky`, looks.ui.label, 2);
      drawText(sheet, x + 8, 66, `${p.map.landmark} x${p.anchors}, ${p.tris} triangles`, looks.ui.label, 2);
      sheet.blit(p.overview, x, 90);
      sheet.blit(p.close, x + Math.max(0, (p.overview.width - p.close.width) / 2), 90 + 1000 + 30);
      x += p.overview.width + 10;
    }
    mkdirSync(paths.sheets, { recursive: true });
    writeFileSync(join(paths.sheets, 'maps.png'), encodePng(sheet));
  }, 240_000);
});

describe('the Black Gate from its arena', () => {
  const gates = MODULES.filter((m) => m.role === 'gate');

  it('stands on every gate module: its towers on blocked cells, its opening the road', () => {
    expect(gates.length).toBeGreaterThanOrEqual(2);
    const [width, , depth] = built.black_gate?.info.size ?? [];
    for (const m of gates) {
      const j = m.cells.findIndex((row) => row.includes('X'));
      expect(m.cells[j]?.indexOf('X'), `${m.id}: the X on the road`).toBeGreaterThanOrEqual(8);
      // Every cell the model's footprint touches, rows j ± depth/2 and columns 12 ± width/2.
      const half = Math.ceil((depth as number) / 2);
      for (let y = j - half; y <= j + half; y++)
        for (let x = SIZE / 2 - (width as number) / 2; x < SIZE / 2 + (width as number) / 2; x++) {
          const c = m.cells[y]?.[x];
          const opening = x >= 8 && x < 16;
          expect(
            c === '#',
            `${m.id} (${x}, ${y}): ${opening ? 'the opening is open' : 'a tower stands on cliff'}`,
          ).toBe(!opening);
        }
    }
  });

  it('reads as the region’s end from the arena, and draws its sheet', async () => {
    const looks = await loadSheetLooks();
    const { haze, sun } = SKY_COLOURS.gate as { haze: number; sun: number };
    const view = { ...VIEWS.game, yaw: 225, label: 'game angle' };
    const arena = MODULES.find((m) => m.role === 'arena') as (typeof MODULES)[0];
    const panels = gates.map((gate) => {
      const at =
        (k: number) =>
        (i: number, j: number, y = 0) =>
          [i + 0.5, y, k * SIZE + SIZE - 1 - j + 0.5] as Vec3;
      const tris: Tri[] = [];
      [arena, gate].forEach((m, k) => {
        tris.push(...modulePieces(m.cells, at(k), new Rng(`sheet/black_gate/${gate.id}/${k}`)));
        m.cells.forEach((row, j) => {
          if (row.includes('X')) tris.push(...place('black_gate', gateAt(at(k), j), 0, Math.PI));
        });
      });
      // The colossus standing in the arena's middle, facing the gate; the Wayfarer on the road before it.
      tris.push(
        ...place('last_pilgrim', [SIZE / 2, 0, SIZE / 2]),
        ...armed([SIZE / 2 + 2.5, 0, SIZE / 2 + 9]),
      );
      const target: Vec3 = [SIZE / 2, 0, SIZE * 1.2];
      const frame = new Frame(new Camera(view, target, SIZE * 0.8, 1000, 1300), haze);
      drawSolid(frame, tris, (tri) => {
        const c = tri.p.reduce((s, p) => [s[0] + p[0] / 3, s[1] + p[2] / 3], [0, 0]);
        const far = Math.hypot(c[0] - target[0], c[1] - target[2]);
        return mixRgb(
          mixRgb(shadeOf(tri, looks), sun, 0.3),
          haze,
          Math.min(0.8, 0.15 + Math.max(0, (far - 12) / 40)),
        );
      });
      return { id: gate.id, image: frame.img.downsample(2) };
    });
    const sheet = new Image(
      panels.reduce((w, p) => w + p.image.width + 10, 0),
      90 + 650,
      looks.ui.panel,
    );
    drawText(sheet, 12, 12, 'the black gate from its arena, gate sky, game angle', looks.ui.text, 2);
    let x = 0;
    for (const p of panels) {
      drawText(sheet, x + 8, 52, `${arena.id} + ${p.id}`, looks.ui.label, 2);
      sheet.blit(p.image, x, 90);
      x += p.image.width + 10;
    }
    mkdirSync(paths.sheets, { recursive: true });
    writeFileSync(join(paths.sheets, 'black_gate_arena.png'), encodePng(sheet));
  }, 240_000);
});
