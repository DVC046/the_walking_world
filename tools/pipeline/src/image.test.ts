import { describe, expect, it } from 'vitest';
import { wrap } from './font';
import { decodePng, diffImages, encodePng, Image, mix } from './image';

describe('images', () => {
  it('encode to PNG and decode back to the same pixels, the same bytes every time', () => {
    const img = new Image(5, 3, 0x102030);
    img.set(1, 1, 0xff8000);
    img.set(4, 2, 0x00ff00, 0.5);
    const png = encodePng(img);
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(encodePng(img).equals(png)).toBe(true);
    const back = decodePng(png);
    expect([back.width, back.height]).toEqual([5, 3]);
    expect(back.get(1, 1)).toBe(0xff8000);
    expect(back.get(4, 2)).toBe(mix(0x102030, 0x00ff00, 0.5));
  });

  it('count the pixels that differ from a baseline', () => {
    const a = new Image(4, 4, 0);
    const b = new Image(4, 4, 0);
    b.set(2, 2, 0xffffff);
    b.set(0, 0, 0x050505);
    const { changed, image } = diffImages(a, b, 0xff0000);
    expect(changed).toBe(1);
    expect(image.get(2, 2)).toBe(0xff0000);
    expect(diffImages(a, new Image(2, 2), 0xff0000).changed).toBe(16);
  });

  it('downsample by averaging', () => {
    const img = new Image(2, 2, 0);
    img.set(0, 0, 0xffffff);
    img.set(1, 1, 0xffffff);
    expect(img.downsample(2).get(0, 0)).toBe(0x808080);
  });
});

describe('the font', () => {
  it('wraps at spaces, and cuts a word longer than a line', () => {
    expect(wrap('a bb ccc dddd', 6)).toEqual(['a bb', 'ccc', 'dddd']);
    expect(wrap('abcdefgh', 3)).toEqual(['abc', 'def', 'gh']);
  });
});
