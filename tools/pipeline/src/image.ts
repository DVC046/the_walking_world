// An RGBA image for the review sheets, and a PNG encoder and decoder (node:zlib): no image library.
import { deflateSync, inflateSync } from 'node:zlib';

/** 0xRRGGBB. */
export type Rgb = number;

export class Image {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number, fill: Rgb = 0) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
    this.fill(fill);
  }

  fill(color: Rgb, x0 = 0, y0 = 0, w = this.width, h = this.height): this {
    for (let y = Math.max(0, y0); y < Math.min(this.height, y0 + h); y++)
      for (let x = Math.max(0, x0); x < Math.min(this.width, x0 + w); x++) this.set(x, y, color);
    return this;
  }

  /** Paints one pixel, blended over what is there when `alpha` < 1; outside the image does nothing. */
  set(x: number, y: number, color: Rgb, alpha = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    const d = this.data;
    const a = Math.max(0, Math.min(1, alpha));
    d[i] = Math.round((d[i] as number) * (1 - a) + ((color >> 16) & 255) * a);
    d[i + 1] = Math.round((d[i + 1] as number) * (1 - a) + ((color >> 8) & 255) * a);
    d[i + 2] = Math.round((d[i + 2] as number) * (1 - a) + (color & 255) * a);
    d[i + 3] = 255;
  }

  get(x: number, y: number): Rgb {
    const i = (y * this.width + x) * 4;
    const d = this.data;
    return ((d[i] as number) << 16) | ((d[i + 1] as number) << 8) | (d[i + 2] as number);
  }

  blit(src: Image, x0: number, y0: number): this {
    for (let y = 0; y < src.height; y++)
      for (let x = 0; x < src.width; x++) this.set(x0 + x, y0 + y, src.get(x, y));
    return this;
  }

  /** The same picture by its brightness alone (Rec. 709 weights). */
  grayscale(): Image {
    const out = new Image(this.width, this.height);
    const d = this.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] as number) * 0.2126 + (d[i + 1] as number) * 0.7152 + (d[i + 2] as number) * 0.0722;
      out.data.fill(Math.round(v), i, i + 3);
      out.data[i + 3] = d[i + 3] as number;
    }
    return out;
  }

  /**
   * A box filter: `factor` × `factor` pixels to one (the sheets draw at twice the size, for smooth edges).
   * See-through pixels lend no colour, so an edge on nothing gets no dark rim.
   */
  downsample(factor: number): Image {
    const out = new Image(Math.floor(this.width / factor), Math.floor(this.height / factor));
    const n = factor * factor;
    for (let y = 0; y < out.height; y++)
      for (let x = 0; x < out.width; x++) {
        const sum: [number, number, number] = [0, 0, 0];
        let alpha = 0;
        for (let dy = 0; dy < factor; dy++)
          for (let dx = 0; dx < factor; dx++) {
            const i = ((y * factor + dy) * this.width + x * factor + dx) * 4;
            const a = this.data[i + 3] as number;
            alpha += a;
            sum[0] += (this.data[i] as number) * a;
            sum[1] += (this.data[i + 1] as number) * a;
            sum[2] += (this.data[i + 2] as number) * a;
          }
        const o = (y * out.width + x) * 4;
        out.data.set(
          sum.map((s) => (alpha ? Math.round(s / alpha) : 0)),
          o,
        );
        out.data[o + 3] = Math.round(alpha / n);
      }
    return out;
  }
}

/** Mixes two colours: `t` = 0 is `a`, 1 is `b`. */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const ch = (shift: number) =>
    Math.max(0, Math.min(255, Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Uint8Array): number => {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC[(c ^ b) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  out.set(body, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** 8-bit RGBA, no filter: the same image is always the same bytes. */
export function encodePng(img: Image): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(img.width, 0);
  header.writeUInt32BE(img.height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const stride = img.width * 4;
  const raw = Buffer.alloc((stride + 1) * img.height);
  for (let y = 0; y < img.height; y++)
    raw.set(img.data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ]);
}

const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/** Reads an 8-bit RGBA, non-interlaced PNG (what `encodePng` and most tools write). */
export function decodePng(bytes: Uint8Array): Image {
  const buf = Buffer.from(bytes);
  if (!buf.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  let at = 8;
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  while (at < buf.length) {
    const length = buf.readUInt32BE(at);
    const type = buf.toString('latin1', at + 4, at + 8);
    const body = buf.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0)
        throw new Error('only 8-bit RGBA, non-interlaced PNGs are read');
    } else if (type === 'IDAT') idat.push(body);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const img = new Image(width, height);
  const stride = width * 4;
  const d = img.data;
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] as number;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x] as number;
      const a = x >= 4 ? (d[y * stride + x - 4] as number) : 0;
      const b = y > 0 ? (d[(y - 1) * stride + x] as number) : 0;
      const c = x >= 4 && y > 0 ? (d[(y - 1) * stride + x - 4] as number) : 0;
      const pred = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter];
      if (pred === undefined) throw new Error(`unknown PNG filter ${filter}`);
      d[y * stride + x] = (v + pred) & 255;
    }
  }
  return img;
}

/** Pixels that differ by more than `tolerance` on a channel, painted `mark` over a dimmed `current`. */
export function diffImages(current: Image, baseline: Image, mark: Rgb, tolerance = 8) {
  const image = new Image(current.width, current.height);
  if (current.width !== baseline.width || current.height !== baseline.height)
    return { changed: current.width * current.height, image: image.blit(current, 0, 0) };
  let changed = 0;
  for (let y = 0; y < current.height; y++)
    for (let x = 0; x < current.width; x++) {
      const a = current.get(x, y);
      const b = baseline.get(x, y);
      const differs = [16, 8, 0].some((s) => Math.abs(((a >> s) & 255) - ((b >> s) & 255)) > tolerance);
      if (differs) changed++;
      image.set(x, y, differs ? mark : mix(0, a, 0.35));
    }
  return { changed, image };
}
