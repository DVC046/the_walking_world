// The light and air of a map as data (docs/game/11-art-direction.md#camera-and-light): one warm low sun,
// cool light from the sky in the shade, a haze the fog fades into at the map's edge, ash motes drifting
// down with a few embers among them. No three here; `Atmosphere.tsx` draws it.
import { Rng, TAU } from '@ww/shared';
import type { MapDef } from '@ww/shared/schemas';
import { SCENE } from '../palette';

/** A map names its sky in its data (`MapDef.sky`, docs/game/11-art-direction.md#camera-and-light). */
export type Sky = MapDef['sky'];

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
  /** How many flakes of ash and embers hang in the air; none given: `MOTE_COUNT`. */
  motes?: { ash: number; embers: number };
}

export const SKIES: Record<Sky, SkyLook> = {
  amber: {
    haze: SCENE.amberHaze,
    sun: SCENE.amberSun,
    sunIntensity: 5,
    sunDirection: [0.55, 0.8, -1.15],
    skyLight: SCENE.amberShade,
    groundLight: SCENE.bounce,
    ambient: 3.6,
    fog: { near: 10, far: 74 },
    grade: { shade: 0xf4f2ff, light: 0xfff2e0, saturation: 0.96, exposure: 1.3, corners: 0.42 },
  },
  dusk: {
    haze: SCENE.haze,
    sun: SCENE.sun,
    sunIntensity: 4.4,
    sunDirection: [0.55, 0.75, -1.15],
    skyLight: SCENE.duskShade,
    groundLight: SCENE.bounce,
    ambient: 4,
    fog: { near: 8, far: 62 },
    grade: { shade: 0xf0f0ff, light: 0xffeedd, saturation: 0.92, exposure: 1.3, corners: 0.45 },
  },
  gate: {
    haze: SCENE.gateHaze,
    sun: SCENE.gateSun,
    sunIntensity: 4.6,
    sunDirection: [0.6, 0.5, -1.1],
    skyLight: SCENE.gateShade,
    groundLight: SCENE.bounce,
    ambient: 3.7,
    fog: { near: 5, far: 52 },
    grade: { shade: 0xf3eeff, light: 0xffe8da, saturation: 0.88, exposure: 1.28, corners: 0.5 },
  },
  // Falling ash: a white sun through it, soft shade, little colour, and the far ground gone.
  ashfall: {
    haze: SCENE.ashfallHaze,
    sun: SCENE.ashfallSun,
    sunIntensity: 3.6,
    sunDirection: [0.55, 0.85, -1.15],
    skyLight: SCENE.ashfallShade,
    groundLight: SCENE.bounce,
    ambient: 4.6,
    fog: { near: -4, far: 40 },
    grade: { shade: 0xf0f4ff, light: 0xfffaf0, saturation: 0.72, exposure: 1.42, corners: 0.26 },
    motes: { ash: 420, embers: 0 },
  },
  // The moon: blue, and every light the game drives stands out of it.
  night: {
    haze: SCENE.nightHaze,
    sun: SCENE.nightMoon,
    sunIntensity: 4.6,
    sunDirection: [0.6, 0.75, -1.1],
    skyLight: SCENE.nightShade,
    groundLight: SCENE.nightHaze,
    ambient: 3.8,
    fog: { near: 6, far: 54 },
    grade: { shade: 0xd4e0ff, light: 0xf0f4ff, saturation: 0.66, exposure: 1.35, corners: 0.48 },
    motes: { ash: 90, embers: 22 },
  },
  // First light: gold on the stone, rose in the shade, the clearest air of all.
  dawn: {
    haze: SCENE.dawnHaze,
    sun: SCENE.dawnSun,
    sunIntensity: 5.4,
    sunDirection: [0.65, 0.62, -1.1],
    skyLight: SCENE.dawnShade,
    groundLight: SCENE.bounce,
    ambient: 4.5,
    fog: { near: 20, far: 100 },
    grade: { shade: 0xf0f0fa, light: 0xfff2d8, saturation: 1, exposure: 1.38, corners: 0.3 },
    motes: { ash: 60, embers: 0 },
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

export function motes(
  kind: keyof typeof MOTE_COUNT,
  count: number = MOTE_COUNT[kind],
  seed = 'atmosphere',
): Mote[] {
  const rng = new Rng(seed).fork(kind);
  const ember = kind === 'embers';
  return Array.from({ length: count }, () => ({
    x: rng.range(0, MOTE_BOX.width),
    y: rng.range(0, MOTE_BOX.height),
    z: rng.range(0, MOTE_BOX.depth),
    vx: rng.range(0.15, 0.45),
    vy: ember ? rng.range(0.3, 0.7) : -rng.range(0.15, 0.35),
    vz: rng.range(-0.1, 0.2),
    phase: rng.range(0, TAU),
    size: ember ? rng.range(0.04, 0.07) : rng.range(0.025, 0.055),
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
