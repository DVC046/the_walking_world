// How light is painted in the effects (docs/systems/effects.md#the-light): soft to its edges, hot where it is thickest
// (past 1, so the bloom takes it up: rendering/post/Grade.tsx) and broken by the ground's own noise, never a flat cut
// shape. Each look reads the unit shape's `uv` alone; an instance's colour tints it and fades it to black.
import {
  cos,
  Fn,
  float,
  length,
  max,
  mix,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

type Num = THREE.Node<'float'>;

/** Seconds the effects' own stir has run (`SmokeField.tsx` drives it). */
export const stir = uniform(0);

let noise: THREE.Texture | undefined;

/** The ground's noise (r stains, g cloud, b wind; tools/pipeline/src/ground/bake.ts), one texture for every effect. */
export function noiseMap(): THREE.Texture {
  if (!noise) {
    noise = new THREE.TextureLoader().load('/art/ground/noise.webp');
    noise.wrapS = THREE.RepeatWrapping;
    noise.wrapT = THREE.RepeatWrapping;
  }
  return noise;
}

/** The noise over the ground, `metres` a tile, drifting with the stir. */
export const groundNoise = (metres: number, drift = 0) =>
  texture(noiseMap(), positionWorld.xz.div(metres).add(vec2(stir.mul(drift), stir.mul(drift * -0.7))));

/**
 * - `band`: a ring or crescent on a slice (shapes.ts): hot along its outer edge, trailing inward.
 * - `line`: a thin ring: soft both ways.
 * - `disc`: a pool of light, full in the middle.
 * - `beam`: along a strip, soft across, thin at both ends.
 * - `streak`: along a strip, soft across, full at its far end and gone at its start.
 * - `swathe`: a strip soft across its depth (`uv.y`), whole along it.
 * - `column`: a standing column of light: thick where it faces the eye, thinning upward.
 * - `orb`: a solid ball drawn as light: full where it faces the eye, gone at its edge.
 * - `sigil`: the Mark's sign on a 2 × 2 plane: rings, ticks and two turning triangles.
 */
export type Look = 'band' | 'line' | 'disc' | 'beam' | 'streak' | 'swathe' | 'column' | 'orb' | 'sigil';

const ridge = (d: Num, width: number): Num => float(1).sub(smoothstep(0, width, d.abs())) as unknown as Num;

/** The sides of a triangle inside the unit circle, turned by `turn`: the distance from its edge. */
const triangle = (p: THREE.Node<'vec2'>, turn: Num, size: number): Num => {
  const c = cos(turn);
  const s = sin(turn);
  const q = vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)));
  const a = q.y.negate();
  const b = q.x.mul(0.866).add(q.y.mul(0.5));
  const d = q.x.mul(-0.866).add(q.y.mul(0.5));
  return max(a, max(b, d)).sub(size) as unknown as Num;
};

const sigil = Fn(() => {
  const p = uv().sub(0.5).mul(2);
  const r = length(p);
  const at = p.y.atan(p.x);
  const inside = float(1).sub(smoothstep(0.96, 1, r));
  // Twelve ticks between the two outer rings, and a second count turning against them.
  const ticks = smoothstep(0.86, 0.97, cos(at.mul(12).add(stir.mul(0.8))))
    .mul(smoothstep(0.8, 0.82, r))
    .mul(float(1).sub(smoothstep(0.9, 0.92, r)));
  const lines = ridge(r.sub(0.95) as unknown as Num, 0.035)
    .add(ridge(r.sub(0.77) as unknown as Num, 0.018).mul(0.7))
    .add(ticks.mul(0.9))
    .add(ridge(triangle(p, stir.mul(0.9) as unknown as Num, 0.37), 0.022).mul(0.85))
    .add(ridge(triangle(p, stir.mul(-0.6).add(Math.PI) as unknown as Num, 0.37), 0.022).mul(0.55))
    .add(ridge(r.sub(0.16) as unknown as Num, 0.03));
  const pool = float(1).sub(r.clamp(0, 1)).pow(1.4).mul(0.3);
  return lines.add(pool).mul(inside);
});

/** How bright a look is at a fragment, 0 to about 2. */
export function lightOf(look: Look, facing?: Num): Num {
  const at = uv();
  const across = float(1).sub(at.x.sub(0.5).abs().mul(2)).clamp(0, 1);
  switch (look) {
    case 'band': {
      const v = at.y;
      const edge = smoothstep(1, 0.9, v).mul(v.pow(5)).mul(1.9);
      const tail = v
        .pow(1.6)
        .mul(smoothstep(1, 0.96, v))
        .mul(mix(float(0.1), float(0.7), groundNoise(3.1, 0.06).r));
      return edge.add(tail) as unknown as Num;
    }
    case 'line':
      return float(1)
        .sub(at.y.sub(0.5).abs().mul(2))
        .clamp(0, 1)
        .pow(1.8)
        .mul(mix(float(0.45), float(1.5), groundNoise(4.3, 0.03).r)) as unknown as Num;
    case 'disc': {
      const d = length(at.sub(0.5)).mul(2);
      return float(1).sub(d.clamp(0, 1)).pow(1.7).mul(1.8) as unknown as Num;
    }
    case 'beam':
      return across
        .pow(1.6)
        .mul(smoothstep(0, 0.3, at.y))
        .mul(smoothstep(1, 0.7, at.y))
        .mul(1.5) as unknown as Num;
    case 'streak': {
      // Strips run from their origin (`uv.y` 0 at the far end of a plane turned to the ground).
      const along = float(1).sub(at.y);
      const thin = across.pow(mix(float(6), float(1.6), along));
      return thin.mul(along.pow(1.4)).mul(2) as unknown as Num;
    }
    case 'swathe':
      return float(1)
        .sub(at.y.sub(0.5).abs().mul(2))
        .clamp(0, 1)
        .pow(0.8)
        .mul(mix(float(0.5), float(1.6), groundNoise(2.3, 0.12).r)) as unknown as Num;
    case 'column':
      return (facing ?? float(1))
        .abs()
        .clamp(0, 1)
        .pow(1.5)
        .mul(float(1).sub(at.y).clamp(0, 1).pow(1.3))
        .mul(1.5) as unknown as Num;
    case 'orb':
      return (facing ?? float(1)).clamp(0, 1).pow(2.4).mul(1.6) as unknown as Num;
    case 'sigil':
      return sigil().mul(1.7) as unknown as Num;
  }
}

/** A look as a colour (white: an instance or the material's own colour tints it). */
export const painted = (look: Look, facing?: Num): THREE.Node<'vec3'> =>
  vec3(lightOf(look, facing)) as unknown as THREE.Node<'vec3'>;
