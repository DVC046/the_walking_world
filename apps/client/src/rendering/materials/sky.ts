// The light and air of a map as data (docs/game/11-art-direction.md#camera-and-light): one warm low sun,
// cool light from the sky in the shade, a haze the fog fades into at the map's edge, ash motes drifting
// down with a few embers among them. No three here; `Atmosphere.tsx` draws it.
import { Rng, TAU } from '@ww/shared';
import { SCENE } from '../palette';

/** A map names its sky in its data (`MapDef.sky`, docs/game/11-art-direction.md#camera-and-light). */
export type Sky = 'amber' | 'dusk' | 'gate';

export interface SkyLook {
  /** The background and the fog's colour. */
  haze: number;
  sun: number;
  sunIntensity: number;
  /** Toward the sun, in world axes (the camera looks from −X −Z): from the screen's left, a little toward the viewer, low. */
  sunDirection: readonly [number, number, number];
  /** The hemisphere: the sky's cool light from above, the ground's dark below. */
  skyLight: number;
  groundLight: number;
  ambient: number;
  /** Where the fog starts and is whole, in m beyond the point the camera looks at. */
  fog: { near: number; far: number };
  /** The picture's grade (rendering/post/Grade.tsx): what shade and light are multiplied by, the corners' dark. */
  grade: { shade: number; light: number; saturation: number; exposure: number; corners: number };
}

export const SKIES: Record<Sky, SkyLook> = {
  amber: {
    haze: SCENE.amberHaze,
    sun: SCENE.amberSun,
    sunIntensity: 4.2,
    sunDirection: [0.55, 0.8, -1.15],
    skyLight: SCENE.amberShade,
    groundLight: SCENE.bounce,
    ambient: 2.9,
    fog: { near: 10, far: 74 },
    grade: { shade: 0xe6ecff, light: 0xfff4e4, saturation: 0.94, exposure: 1.12, corners: 0.5 },
  },
  dusk: {
    haze: SCENE.haze,
    sun: SCENE.sun,
    sunIntensity: 3.3,
    sunDirection: [0.55, 0.75, -1.15],
    skyLight: SCENE.duskShade,
    groundLight: SCENE.bounce,
    ambient: 3.1,
    fog: { near: 8, far: 62 },
    grade: { shade: 0xdde6ff, light: 0xffeede, saturation: 0.94, exposure: 1.12, corners: 0.55 },
  },
  gate: {
    haze: SCENE.gateHaze,
    sun: SCENE.gateSun,
    sunIntensity: 3.6,
    sunDirection: [0.6, 0.5, -1.1],
    skyLight: SCENE.gateShade,
    groundLight: SCENE.bounce,
    ambient: 2.6,
    fog: { near: 5, far: 52 },
    grade: { shade: 0xe2e0ff, light: 0xffe9dc, saturation: 0.9, exposure: 1.14, corners: 0.62 },
  },
};

/** The motes fill a box this big round the point the camera looks at, in m; they wrap inside it. */
export const MOTE_BOX = { width: 48, height: 14, depth: 48 } as const;
export const MOTE_COUNT = { ash: 140, embers: 14 } as const;

export interface Mote {
  x: number;
  y: number;
  z: number;
  /** Drift in m/s: ash sinks, embers rise. */
  vx: number;
  vy: number;
  vz: number;
  /** The sway's phase and the mote's radius in m. */
  phase: number;
  size: number;
}

export function motes(kind: keyof typeof MOTE_COUNT, seed = 'atmosphere'): Mote[] {
  const rng = new Rng(seed).fork(kind);
  const ember = kind === 'embers';
  return Array.from({ length: MOTE_COUNT[kind] }, () => ({
    x: rng.range(0, MOTE_BOX.width),
    y: rng.range(0, MOTE_BOX.height),
    z: rng.range(0, MOTE_BOX.depth),
    vx: rng.range(0.15, 0.45),
    vy: ember ? rng.range(0.3, 0.7) : -rng.range(0.15, 0.35),
    vz: rng.range(-0.1, 0.2),
    phase: rng.range(0, TAU),
    size: ember ? rng.range(0.04, 0.07) : rng.range(0.04, 0.09),
  }));
}

const wrap = (v: number, size: number) => (((v % size) + size) % size) - size / 2;

/** Where a mote is at `t` seconds, in the box round (`cx`, `cz`): it drifts, sways and wraps. */
export function motePosition(
  m: Mote,
  t: number,
  cx: number,
  cz: number,
  out: { x: number; y: number; z: number },
): void {
  const sway = Math.sin(t * 0.8 + m.phase) * 0.35;
  out.x = cx + wrap(m.x + m.vx * t + sway - cx, MOTE_BOX.width);
  out.y = wrap(m.y + m.vy * t, MOTE_BOX.height) + MOTE_BOX.height / 2;
  out.z = cz + wrap(m.z + m.vz * t - sway - cz, MOTE_BOX.depth);
}
