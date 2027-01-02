// The texture side of a rework (ADR 0027): the draft's 4k–8k base colour made WebP at the budget's size,
// and the hues that tell its painted light (a glowing seam) from its stone.
import sharp from 'sharp';

/** RGB pixels, row by row from the top. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array;
}

/** The image as RGB pixels, resized to `size` square when given. */
export async function decodePixels(image: Uint8Array, size?: number): Promise<Pixels> {
  let pipeline = sharp(Buffer.from(image)).removeAlpha();
  if (size) pipeline = pipeline.resize(size, size, { fit: 'fill' });
  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data) };
}

/** The image as WebP, `size` px square: what the game downloads. */
export async function toWebp(image: Uint8Array, size: number): Promise<Uint8Array> {
  const webp = await sharp(Buffer.from(image))
    .removeAlpha()
    .resize(size, size, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality: 88, effort: 6 })
    .toBuffer();
  return new Uint8Array(webp);
}

/** The texel at (u, v), wrapped; glTF's v runs down the image. */
export function texel(pixels: Pixels, u: number, v: number): [number, number, number] {
  const wrap = (t: number) => t - Math.floor(t);
  const x = Math.min(pixels.width - 1, Math.floor(wrap(u) * pixels.width));
  const y = Math.min(pixels.height - 1, Math.floor(wrap(v) * pixels.height));
  const i = (y * pixels.width + x) * 3;
  return [pixels.data[i] as number, pixels.data[i + 1] as number, pixels.data[i + 2] as number];
}

/** A painted light: of the hues (degrees, from…to round the wheel), saturated and bright. */
export function glows(rgb: readonly [number, number, number], hues: readonly [number, number]): boolean {
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const span = max - Math.min(r, g, b);
  if (span === 0 || max < 0.45 * 255 || span / max < 0.4) return false;
  const sector = max === r ? (g - b) / span : max === g ? 2 + (b - r) / span : 4 + (r - g) / span;
  const hue = (sector * 60 + 360) % 360;
  const [from, to] = hues;
  return from <= to ? hue >= from && hue <= to : hue >= from || hue <= to;
}

/**
 * Where the draft's triangles lie on the texture (`width` px square): 1 inside an island, 0 in the gutters
 * between. Each triangle's pixel centres inside it, and the pixel under its centre (a triangle smaller
 * than a pixel still counts).
 */
export function coverage(uvs: Float32Array, indices: Uint32Array, width: number): Uint8Array {
  const mask = new Uint8Array(width * width);
  const px = (t: number) => Math.min(width - 1, Math.max(0, Math.floor((t - Math.floor(t)) * width)));
  for (let k = 0; k < indices.length; k += 3) {
    const a = (indices[k] as number) * 2;
    const b = (indices[k + 1] as number) * 2;
    const c = (indices[k + 2] as number) * 2;
    const [ax, ay, bx, by, cx, cy] = [uvs[a], uvs[a + 1], uvs[b], uvs[b + 1], uvs[c], uvs[c + 1]].map(
      (t) => (t as number) * width,
    ) as [number, number, number, number, number, number];
    mask[px((ax + bx + cx) / 3 / width) + px((ay + by + cy) / 3 / width) * width] = 1;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const x1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const y1 = Math.min(width - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const [qx, qy] = [x + 0.5, y + 0.5];
        const w0 = ((bx - qx) * (cy - qy) - (by - qy) * (cx - qx)) / area;
        const w1 = ((cx - qx) * (ay - qy) - (cy - qy) * (ax - qx)) / area;
        if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) mask[y * width + x] = 1;
      }
  }
  return mask;
}

/**
 * The gutters filled from the nearest island (`mask` 1), in place: a triangle the simplifier stretched
 * across islands then samples stone, not the black between them.
 */
export function dilate(pixels: Pixels, mask: Uint8Array): void {
  const { width, height, data } = pixels;
  const filled = Uint8Array.from(mask);
  let queue = new Int32Array(width * height);
  let length = 0;
  for (let i = 0; i < filled.length; i++) if (filled[i]) queue[length++] = i;
  if (length === 0) return;
  let next = new Int32Array(width * height);
  while (length > 0) {
    let count = 0;
    for (let q = 0; q < length; q++) {
      const i = queue[q] as number;
      const x = i % width;
      const y = (i - x) / width;
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const n = ny * width + nx;
        if (filled[n]) continue;
        filled[n] = 1;
        data.copyWithin(n * 3, i * 3, i * 3 + 3);
        next[count++] = n;
      }
    }
    [queue, next] = [next, queue];
    length = count;
  }
}

/** RGB pixels as WebP, `size` px square. */
export async function pixelsToWebp(pixels: Pixels, size: number, quality = 88): Promise<Uint8Array> {
  const webp = await sharp(Buffer.from(pixels.data), {
    raw: { width: pixels.width, height: pixels.height, channels: 3 },
  })
    .resize(size, size, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality, effort: 6, smartSubsample: true })
    .toBuffer();
  return new Uint8Array(webp);
}
