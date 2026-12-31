// A small software renderer for the review sheets: flat-shaded triangles with a depth buffer, lines
// with or without occlusion, markers. Deterministic (dsin/dcos, no GPU), so a sheet can be diffed
// against its baseline pixel for pixel.
import type { BuiltNode, ImportedTexture, Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import type { MaterialSlot } from '@ww/shared/rules/assets';
import { Image, type Rgb } from './image';
import { type Pose, placePoint } from './pose';

export interface ViewSpec {
  label: string;
  projection: 'perspective' | 'orthographic';
  /** Degrees around +Y from the front (+Z); 45 looks at the front and the right side. */
  yaw: number;
  /** Degrees above the floor. */
  pitch: number;
  /** Vertical field of view, degrees (perspective only). */
  fov?: number;
}

/** The views a sheet can show; `game` is the game's camera (docs/game/11-art-direction.md#camera-and-light). */
export const VIEWS = {
  game: {
    label: 'game view: yaw 45, pitch 50, fov 30',
    projection: 'perspective',
    yaw: 45,
    pitch: 50,
    fov: 30,
  },
  front: { label: 'front (+z)', projection: 'orthographic', yaw: 0, pitch: 0 },
  side: { label: 'right side (+x)', projection: 'orthographic', yaw: 90, pitch: 0 },
  top: { label: 'top (front down)', projection: 'orthographic', yaw: 0, pitch: 90 },
} as const satisfies Record<string, ViewSpec>;
export type ViewName = keyof typeof VIEWS;

const RAD = Math.PI / 180;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Looks at `target` from the view's angle, far enough that a sphere of `radius` fills the frame. */
export class Camera {
  /** From the target towards the eye. */
  readonly forward: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly target: Vec3;
  readonly width: number;
  readonly height: number;
  private readonly perspective: boolean;
  private readonly distance: number;
  private readonly focal: number;

  constructor(view: ViewSpec, target: Vec3, radius: number, width: number, height: number) {
    this.target = target;
    this.width = width;
    this.height = height;
    const yaw = view.yaw * RAD;
    const pitch = view.pitch * RAD;
    this.forward = [dcos(pitch) * dsin(yaw), dsin(pitch), dcos(pitch) * dcos(yaw)];
    this.right = [dcos(yaw), 0, -dsin(yaw)];
    this.up = cross(this.forward, this.right);
    this.perspective = view.projection === 'perspective';
    const half = Math.min(width, height) / 2;
    if (this.perspective) {
      const fov = (view.fov ?? 30) * RAD;
      this.distance = radius / dsin(fov / 2);
      this.focal = half / (dsin(fov / 2) / dcos(fov / 2));
    } else {
      this.distance = radius * 10;
      this.focal = half / radius;
    }
  }

  /** Screen x, screen y (down) and the distance from the eye along the view. */
  project(p: Vec3): Vec3 {
    const d = sub(p, this.target);
    const dist = this.distance - dot(d, this.forward);
    const k = this.perspective ? this.focal / dist : this.focal;
    return [this.width / 2 + dot(d, this.right) * k, this.height / 2 - dot(d, this.up) * k, dist];
  }

  get isPerspective(): boolean {
    return this.perspective;
  }
}

/** An image with a depth buffer and the camera it is drawn from. */
export class Frame {
  readonly cam: Camera;
  readonly img: Image;
  readonly depth: Float64Array;

  constructor(cam: Camera, background: Rgb) {
    this.cam = cam;
    this.img = new Image(cam.width, cam.height, background);
    this.depth = new Float64Array(cam.width * cam.height).fill(Infinity);
  }
}

export interface Tri {
  p: [Vec3, Vec3, Vec3];
  slot: MaterialSlot;
  /** An imported rework's: the texture's colour at the triangle's centre (else the slot's). */
  color?: Rgb;
  /** Unit, outward. */
  normal: Vec3;
}

/** Every triangle of one look (`built.nodes`, or a variant's) in the asset's space, at rest or posed. */
/** The nodes a smooth rework's skin indexes (its `_skin`): the root, then the declared nodes in their order. */
export const skinJoints = (nodes: Record<string, Vec3>): { name: string | null; pivot: Vec3 }[] => [
  { name: null, pivot: [0, 0, 0] },
  ...Object.entries(nodes).map(([name, pivot]) => ({ name, pivot })),
];

/**
 * The nodes' triangles where `pose` puts them. A smooth rework's vertex (its mesh's `skin`, card M5.B5) goes where its two
 * nodes would put it, blended by its weights (`joints`: `skinJoints` of the asset's nodes).
 */
export function trianglesOf(
  nodes: readonly BuiltNode[],
  pose: Pose = {},
  texture?: ImportedTexture,
  joints?: readonly { name: string | null; pivot: Vec3 }[],
): Tri[] {
  const tris: Tri[] = [];
  const pixels = texture?.pixels;
  const sample = (uvs: Float32Array, a: number, b: number, c: number): Rgb | undefined => {
    if (!texture || !pixels) return undefined;
    const centre = (k: number) =>
      ((uvs[a * 2 + k] as number) + (uvs[b * 2 + k] as number) + (uvs[c * 2 + k] as number)) / 3;
    const wrap = (t: number) => t - Math.floor(t);
    const x = Math.min(texture.width - 1, Math.floor(wrap(centre(0)) * texture.width));
    const y = Math.min(texture.height - 1, Math.floor(wrap(centre(1)) * texture.height));
    const i = (y * texture.width + x) * 3;
    return ((pixels[i] as number) << 16) | ((pixels[i + 1] as number) << 8) | (pixels[i + 2] as number);
  };
  for (const node of nodes)
    for (const { slot, mesh } of node.meshes) {
      const placed = node.name === null ? undefined : pose[node.name];
      const at = (i: number): Vec3 => {
        const [x, y, z] = mesh.positions.subarray(i * 3, i * 3 + 3) as unknown as Vec3;
        const skin = mesh.skin;
        if (!skin || !joints) return placePoint([x, y, z], node.pivot, placed);
        // Where each of its two nodes puts it, blended.
        const world: Vec3 = [x + node.pivot[0], y + node.pivot[1], z + node.pivot[2]];
        const out: Vec3 = [0, 0, 0];
        for (let k = 0; k < 2; k++) {
          const w = skin[i * 4 + 2 + k] as number;
          const joint = joints[skin[i * 4 + k] as number];
          if (!(w > 0) || !joint) continue;
          const { pivot } = joint;
          const q = placePoint(
            [world[0] - pivot[0], world[1] - pivot[1], world[2] - pivot[2]],
            pivot,
            joint.name === null ? undefined : pose[joint.name],
          );
          for (let c = 0; c < 3; c++) out[c] = (out[c] as number) + w * (q[c] as number);
        }
        return out;
      };
      for (let k = 0; k < mesh.indices.length; k += 3) {
        const p: [Vec3, Vec3, Vec3] = [
          at(mesh.indices[k] as number),
          at(mesh.indices[k + 1] as number),
          at(mesh.indices[k + 2] as number),
        ];
        const color = mesh.uvs
          ? sample(
              mesh.uvs,
              mesh.indices[k] as number,
              mesh.indices[k + 1] as number,
              mesh.indices[k + 2] as number,
            )
          : undefined;
        tris.push({
          p,
          slot,
          normal: normalize(cross(sub(p[1], p[0]), sub(p[2], p[0]))),
          ...(color !== undefined && { color }),
        });
      }
    }
  return tris;
}

/** Fills the triangles nearest first per pixel; `shade` gives each its colour. */
export function drawSolid(frame: Frame, tris: readonly Tri[], shade: (tri: Tri) => Rgb) {
  const { cam, img, depth } = frame;
  for (const tri of tris) {
    const [a, b, c] = tri.p.map((p) => cam.project(p)) as [Vec3, Vec3, Vec3];
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const color = shade(tri);
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(cam.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(cam.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const wa = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
        const wb = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
        const wc = 1 - wa - wb;
        if (wa < 0 || wb < 0 || wc < 0) continue;
        // Perspective: 1/distance is what runs straight across the screen.
        const d = cam.isPerspective
          ? 1 / (wa / a[2] + wb / b[2] + wc / c[2])
          : wa * a[2] + wb * b[2] + wc * c[2];
        const i = y * cam.width + x;
        if (d < (depth[i] as number)) {
          depth[i] = d;
          img.set(x, y, color);
        }
      }
  }
}

export interface LineStyle {
  alpha?: number;
  /** Pixels. */
  width?: number;
  /** Pixels on, pixels off. */
  dash?: number;
  /** Hidden behind what is drawn, within `bias` metres. */
  occlude?: boolean;
  bias?: number;
}

/** A line between two points of the asset's space. */
export function drawLine(frame: Frame, from: Vec3, to: Vec3, color: Rgb, style: LineStyle = {}) {
  const { cam, img, depth } = frame;
  const a = cam.project(from);
  const b = cam.project(to);
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  const width = style.width ?? 1;
  const off = Math.floor((width - 1) / 2);
  for (let s = 0; s <= steps; s++) {
    if (style.dash && Math.floor(s / style.dash) % 2 === 1) continue;
    const t = s / steps;
    const x = Math.floor(a[0] + (b[0] - a[0]) * t);
    const y = Math.floor(a[1] + (b[1] - a[1]) * t);
    if (style.occlude) {
      const d = cam.isPerspective ? 1 / ((1 - t) / a[2] + t / b[2]) : a[2] + (b[2] - a[2]) * t;
      if (x < 0 || y < 0 || x >= cam.width || y >= cam.height) continue;
      if (d > (depth[y * cam.width + x] as number) + (style.bias ?? 0.005)) continue;
    }
    for (let dy = 0; dy < width; dy++)
      for (let dx = 0; dx < width; dx++) img.set(x + dx - off, y + dy - off, color, style.alpha ?? 1);
  }
}

/** A cross (a socket) or a hollow square (a node's pivot), always on top. */
export function drawMarker(frame: Frame, at: Vec3, color: Rgb, kind: 'cross' | 'square', size: number) {
  const [x, y] = frame.cam.project(at).map(Math.round) as Vec3;
  const w = Math.max(2, Math.round(size / 6));
  for (let k = -size; k <= size; k++)
    for (let t = 0; t < w; t++) {
      if (kind === 'cross') {
        frame.img.set(x + k, y + k + t, color);
        frame.img.set(x + k, y - k + t, color);
      } else if (Math.abs(k) <= size) {
        frame.img.set(x + k, y - size + t, color);
        frame.img.set(x + k, y + size - t, color);
        frame.img.set(x - size + t, y + k, color);
        frame.img.set(x + size - t, y + k, color);
      }
    }
}
