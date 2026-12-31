// The four pickups are told apart at a glance (card M2.B2): drawn at rest from the client's camera, at one
// scale, 24 px for the lens's width and a little more, every two of them differ over most of what either
// covers (by shape, size or colour). And the picture: each at 24 px and enlarged, to
// `.build/sheets/pickups.png`. Lives beside the fragment for want of a folder of its own.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Asset, buildAsset } from '@ww/assetkit';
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
  type Rgb,
  type SheetLooks,
  shadeOf,
  trianglesOf,
  VIEWS,
} from '@ww/pipeline';
import { beforeAll, expect, it } from 'vitest';
import ashstone from '../ashstone/asset';
import lens from '../crystal_lens/asset';
import relic from '../relic_parts/asset';
import fragment from './asset';

/** The client's camera looks from the south-west: yaw 225 in the sheet's terms (assets/module.test.ts). */
const VIEW = { ...VIEWS.game, yaw: 225 };
const PX = 24;
/** Drawn at twice the size and filtered down, as the sheets are. */
const SUPER = 2;
const BACK = 0x000000;
/** Two colours differ when a channel does by this much (of 255). */
const COLOUR = 48;
/** How much of what either covers two pickups must differ on. */
const APART = 0.6;

const PICKUPS: [string, Asset][] = [
  ['resonance_fragment', fragment],
  ['ashstone', ashstone],
  ['relic_parts', relic],
  ['crystal_lens', lens],
];

let looks: SheetLooks;
const views = new Map<string, Image>();
beforeAll(async () => {
  looks = await loadSheetLooks();
  const sources = discoverAssets(pipelinePaths().assets).sources;
  for (const [id, spec] of PICKUPS) {
    // An imported rework (ashstone) comes with its source and texture through the pipeline.
    const source = sources.find((s) => s.id === id);
    const asset = spec.import && source ? await loadAsset(source) : spec;
    const built = buildAsset(asset);
    const frame = new Frame(new Camera(VIEW, [0, 0.22, 0], 0.32, PX * SUPER, PX * SUPER), BACK);
    drawSolid(frame, trianglesOf(built.nodes, {}, built.texture), (tri) => shadeOf(tri, looks));
    views.set(id, frame.img.downsample(SUPER));
  }
});

const channels = (c: Rgb) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const covered = (c: Rgb) => channels(c).some((v) => v > 8);
const differ = (a: Rgb, b: Rgb) => {
  const [x, y] = [channels(a), channels(b)];
  return x.some((v, k) => Math.abs(v - (y[k] as number)) > COLOUR);
};

const pairs = PICKUPS.flatMap(([a], i) => PICKUPS.slice(i + 1).map(([b]) => [a, b] as const));
it.each(pairs)('%s is told apart from %s at 24 px', (a, b) => {
  const [x, y] = [views.get(a), views.get(b)] as [Image, Image];
  let either = 0;
  let apart = 0;
  for (let j = 0; j < PX; j++)
    for (let i = 0; i < PX; i++) {
      const [p, q] = [x.get(i, j), y.get(i, j)];
      if (!covered(p) && !covered(q)) continue;
      either++;
      if (covered(p) !== covered(q) || differ(p, q)) apart++;
    }
  expect(either).toBeGreaterThan(20);
  expect(apart / either).toBeGreaterThanOrEqual(APART);
});

it('draws the four at 24 px, and enlarged', () => {
  const ZOOM = 8;
  const cell = PX * ZOOM + 16;
  const sheet = new Image(cell * PICKUPS.length + 16, cell + PX + 76, looks.ui.panel);
  drawText(sheet, 12, 12, 'pickups at 24 px: fragment, ashstone, relic parts, lens', looks.ui.text, 2);
  PICKUPS.forEach(([id], k) => {
    const view = views.get(id) as Image;
    const x0 = 16 + k * cell;
    sheet.blit(view, x0, 44);
    for (let j = 0; j < PX; j++)
      for (let i = 0; i < PX; i++)
        sheet.fill(view.get(i, j), x0 + i * ZOOM, 44 + PX + 16 + j * ZOOM, ZOOM, ZOOM);
  });
  const { sheets } = pipelinePaths();
  mkdirSync(sheets, { recursive: true });
  writeFileSync(join(sheets, 'pickups.png'), encodePng(sheet));
});
