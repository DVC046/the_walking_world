// The three sites read as "something to find" (card M2.B1): each one's light (the shrine's stone, the
// workshop's lamps, the camp's fire) shows from the client's camera, the south-west at the game's pitch, when
// the site is turned by quarters as the client may set it (a site open all round, at every turn; the workshop,
// when the camera looks at its front from the left: its lamps hang on the front wall under the eave, and from the
// porch's side or behind, the column of light the client draws on top carries it, M2.C3, card M5.B9). And the picture: the three at the game angle beside the Last Pilgrim and the Wayfarer, for
// scale, to `.build/sheets/sites.png`. Lives beside the workshop for want of a folder of its own.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Asset, type BuiltAsset, buildAsset, rotate, type Vec3 } from '@ww/assetkit';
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
  shadeOf,
  type Tri,
  trianglesOf,
  VIEWS,
} from '@ww/pipeline';
import { describe, expect, it } from 'vitest';
import wayfarerSpec from '../../character/wayfarer/asset';
import pilgrimSpec from '../../colossus/last_pilgrim/asset';
import ashGround from '../../terrain/ash_ground/asset';
import shrineSpec from '../forgotten_shrine/asset';
import settlement from '../hidden_settlement/asset';
import workshopSpec from './asset';

/** An imported rework (the shrine, the workshop, the Wayfarer, the colossus) comes with its source and texture through the pipeline. */
const sources = discoverAssets(pipelinePaths().assets).sources;
async function loaded(spec: Asset): Promise<Asset> {
  const source = sources.find((s) => s.id === spec.id);
  return spec.import && source ? loadAsset(source) : spec;
}
const shrine = await loaded(shrineSpec);
const wayfarer = await loaded(wayfarerSpec);
const pilgrim = await loaded(pilgrimSpec);
const workshop = await loaded(workshopSpec);

/** The client's camera looks from the south-west: yaw 225 in the sheet's terms (assets/module.test.ts). */
const VIEW = { ...VIEWS.game, yaw: 225, label: 'game angle' };
const QUARTER = Math.PI / 2;
/** How much of a light, drawn alone, must still show with its whole site round it. */
const SEEN = 0.5;
/** The least a light shows drawn alone (px of the 320 px frame): the imported shrine's bowl of light, ~85 (card M5.B4). */
const LEAST = 75;

/** Each asset built once (the ash is laid hundreds of times). */
const cache = new Map<Asset, BuiltAsset>();
function built(asset: Asset): BuiltAsset {
  const known = cache.get(asset);
  if (known) return known;
  const fresh = buildAsset(asset);
  cache.set(asset, fresh);
  return fresh;
}

/** An asset's triangles at rest, turned by `yaw` and set at `at`. */
function place(asset: Asset, at: Vec3 = [0, 0, 0], yaw = 0): Tri[] {
  const b = built(asset);
  return trianglesOf(b.nodes, {}, b.texture).map((tri) => ({
    ...tri,
    p: tri.p.map((v) => {
      const r = rotate(v, yaw);
      return [r[0] + at[0], r[1] + at[1], r[2] + at[2]] as Vec3;
    }) as Tri['p'],
    normal: rotate(tri.normal, yaw),
  }));
}

const LIGHT = 0xff00ff;
const isLight = (tri: Tri) => tri.slot.startsWith('glow_');

/** Pixels of the site's light seen from the game angle, among the rest of it (or alone). */
function lightPixels(tris: Tri[], alone: boolean): number {
  const frame = new Frame(new Camera(VIEW, [0, 1.5, 0], 6, 320, 320), 0);
  drawSolid(frame, alone ? tris.filter(isLight) : tris, (tri) => (isLight(tri) ? LIGHT : 0x101010));
  let n = 0;
  for (let y = 0; y < frame.img.height; y++)
    for (let x = 0; x < frame.img.width; x++) if (frame.img.get(x, y) === LIGHT) n++;
  return n;
}

/** The turns at which the light must show; the front (+z) turned by `yaw` points at (sin, cos). */
const SITES: [string, Asset, number[]][] = [
  ['forgotten_shrine', shrine, [0, 1, 2, 3]],
  ['ancient_workshop', workshop, [3]],
  ['hidden_settlement', settlement, [0, 1, 2, 3]],
];

describe.each(SITES)('%s', (_id, asset, turns) => {
  it.each(turns)('shows its light from the game angle, turned %i quarters', (turn) => {
    const tris = place(asset, [0, 0, 0], turn * QUARTER);
    const alone = lightPixels(tris, true);
    expect(alone).toBeGreaterThan(LEAST);
    expect(lightPixels(tris, false) / alone).toBeGreaterThanOrEqual(SEEN);
  });
});

it('draws the three sites beside the colossus at the game angle', async () => {
  const looks = await loadSheetLooks();
  const tris: Tri[] = [];
  // Ash underfoot, a tile per cell (set SURFACE low, as the client does).
  for (let x = -16; x < 16; x++)
    for (let z = -8; z < 20; z++) tris.push(...place(ashGround, [x + 0.5, -0.04, z + 0.5]));
  // The sites in a row west to east, their fronts to the camera (south), each with the Wayfarer before it;
  // the colossus walking behind them.
  SITES.forEach(([, asset], i) => {
    const x = 10 - i * 10;
    tris.push(...place(asset, [x, 0, 0], Math.PI));
    tris.push(...place(wayfarer, [x - 1.5, 0, -4], Math.PI * 0.8));
  });
  tris.push(...place(pilgrim, [0, 0, 11], -QUARTER));
  const frame = new Frame(new Camera(VIEW, [0, 3, 3], 14, 2000, 1400), looks.ui.panel);
  drawSolid(frame, tris, (tri) => shadeOf(tri, looks));
  const view = frame.img.downsample(2);
  const sheet = new Image(view.width, view.height + 60, looks.ui.panel);
  drawText(
    sheet,
    12,
    12,
    'the sites beside the last pilgrim, game angle: shrine, workshop, camp',
    looks.ui.text,
    2,
  );
  sheet.blit(view, 0, 60);
  const { sheets } = pipelinePaths();
  mkdirSync(sheets, { recursive: true });
  writeFileSync(join(sheets, 'sites.png'), encodePng(sheet));
}, 120_000);
