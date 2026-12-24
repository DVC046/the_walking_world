import { buildAsset, defineAsset, plate } from '@ww/assetkit';
import { sample } from '@ww/assetkit/sample';
import { beforeAll, describe, expect, it } from 'vitest';
import { encodePng } from './image';
import { loadSheetLooks, type SheetLooks } from './looks';
import { Camera, VIEWS } from './raster';
import { drawSheet } from './sheet';
import { renderView } from './view';

let looks: SheetLooks;
beforeAll(async () => {
  looks = await loadSheetLooks();
});

describe('the looks', () => {
  it('give every slot a colour from the palette, and the glows a light', () => {
    expect(Object.values(looks.slots).every((look) => Number.isInteger(look.color))).toBe(true);
    expect(looks.slots.glow_core.emissive?.glow).toBe(true);
    expect(looks.slots.stone.emissive).toBeUndefined();
  });
});

describe('the camera', () => {
  it('puts the target in the middle; the game view sees the right side on the right, up as up', () => {
    const cam = new Camera(VIEWS.game, [0, 0, 0], 1, 100, 100);
    const [cx, cy] = cam.project([0, 0, 0]);
    expect(cx).toBeCloseTo(50);
    expect(cy).toBeCloseTo(50);
    expect(cam.project([1, 0, -1])[0]).toBeGreaterThan(50);
    expect(cam.project([0, 1, 0])[1]).toBeLessThan(50);
    // Nearer the eye: the front-right corner.
    expect(cam.project([0.5, 0, 0.5])[2]).toBeLessThan(cam.project([-0.5, 0, -0.5])[2]);
  });
});

describe('the sheet', () => {
  it('draws the model over the panel, in the same bytes every time', () => {
    const built = buildAsset(sample);
    const view = renderView(built, VIEWS.front, 120, looks);
    expect(view.get(60, 60)).not.toBe(looks.ui.panel);
    expect(view.get(2, 2)).toBe(looks.ui.panel);
    const a = encodePng(drawSheet({ built }, looks));
    expect(encodePng(drawSheet({ built }, looks)).equals(a)).toBe(true);
  });

  it('lists the problems of a broken build in the problem colour', () => {
    const built = buildAsset({ ...sample, size: [2, 2, 2] }, { strict: false });
    expect(built.problems.length).toBeGreaterThan(0);
    const sheet = drawSheet({ built }, looks);
    let red = 0;
    for (let y = 0; y < sheet.height; y++)
      for (let x = sheet.width / 2; x < sheet.width; x++) if (sheet.get(x, y) === looks.ui.problem) red++;
    expect(red).toBeGreaterThan(100);
  });

  it('grows a strip for the variants, each drawn as it is', () => {
    const tile = defineAsset({
      id: 'test_tile',
      category: 'terrain',
      size: [1, 0.3, 1],
      slots: ['ash'],
      variants: 3,
      build: ({ m, variant }) => m.part(plate(1 - 0.2 * variant, 1, 0.3), { slot: 'ash' }),
    });
    const built = buildAsset(tile, { strict: false });
    const one = drawSheet({ built: buildAsset({ ...tile, variants: 1 }) }, looks);
    expect(drawSheet({ built }, looks).height).toBeGreaterThan(one.height);
    const [a, b] = [0, 2].map((variant) =>
      renderView(built, VIEWS.top, 80, looks, 'solid', false, { variant }),
    ) as [ReturnType<typeof renderView>, ReturnType<typeof renderView>];
    expect(a.get(20, 40)).not.toBe(b.get(20, 40));
  });
});
