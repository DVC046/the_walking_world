// The window through the giant (docs/systems/camera.md#out-of-the-way): where the colossus stands between the camera and
// the Wayfarer (or a boss, or a siege's rocks), a round of it is cut away about the place on the screen, its
// edge broken like the stone it cuts and lit by the core; the rest of the body stays whole and solid. Nothing is made
// transparent, so no pipeline is built when it opens. The places are given in the camera's own space each frame.
import {
  Fn,
  float,
  fract,
  fwidth,
  max,
  normalViewGeometry,
  positionGeometry,
  positionView,
  positionWorld,
  screenCoordinate,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { noiseMap } from '../effects/light';
import { SCENE } from '../palette';

/** The Wayfarer's window, then up to two more; its radius at the place's own distance, in m. */
export const WINDOWS = 3;
const RADIUS = [2.9, 4.2, 4.2] as const;
/**
 * What stands nearer than the place by more than this, in m, is before it. Below 0: what stands just behind it goes too,
 * or the inside of the far flank is left about it like a cave.
 */
const BEFORE = -1.6;

const places = Array.from({ length: WINDOWS }, () => uniform(new THREE.Vector4(0, 0, -1, 0)));
const at = new THREE.Vector3();

/** Window `i` about (x, y, z), `open` 0 (shut) to 1; the camera's matrices as it will draw. */
export function setWindow(
  i: number,
  camera: THREE.Camera,
  x: number,
  y: number,
  z: number,
  open: number,
): void {
  const place = places[i];
  if (!place) return;
  at.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  place.value.set(at.x, at.y, at.z, open);
}

/**
 * How near the Wayfarer's place on the screen a fragment is, 0 on it to 1 past its body and its blade: the window keeps
 * that round clear, so no other body's shape need be drawn there, over the Wayfarer.
 */
export const clearOfWayfarer = Fn(() => {
  const place = places[0] as (typeof places)[number];
  const p = positionView;
  return smoothstep(0.9, 1.7, vec2(p.xy).mul(place.z.div(p.z)).sub(place.xy).length());
});

/** An even weave of thresholds, 0 to 1, by the pixel (interleaved gradient noise: no grid to see). */
export const weave = Fn(() => {
  const p = screenCoordinate.xy.floor();
  return fract(float(52.9829189).mul(fract(p.x.mul(0.06711056).add(p.y.mul(0.00583715)))))
    .mul(0.98)
    .add(0.01);
});

/**
 * How far into an open window a fragment is: below 0 it stays, above it is cut. The edge is the stone's own, eaten into
 * by the noise at the body at rest, so it holds still on the stone while the round moves over it.
 */
const depth = Fn(() => {
  const cut = float(-1).toVar();
  const g = positionGeometry;
  const grain = texture(noiseMap(), vec2(g.x.add(g.y.mul(0.6)), g.z.sub(g.y.mul(0.8))).div(3.1)).r;
  // A limb half in the round would leave its far edge hanging, a thin crescent: what is seen edge-on is cut further out.
  // Read here, before any branch: first read inside one, the normal is nought wherever the window is shut, and the body black.
  const edgeOn = float(1)
    .sub(smoothstep(0.1, 0.65, normalViewGeometry.z.abs()))
    .mul(0.3)
    .toVar();
  places.forEach((place, i) => {
    const p = positionView;
    const on = vec2(p.xy).mul(place.z.div(p.z)).sub(place.xy).length();
    // A cone with its tip at the place: what is just before it is cut less, so no sliver is left hanging.
    const r = float(RADIUS[i] as number)
      .mul(place.w)
      .mul(
        smoothstep(BEFORE, BEFORE + 4, p.z.sub(place.z))
          .mul(0.3)
          .add(0.7),
      );
    const before = p.z.sub(place.z).greaterThan(BEFORE);
    const into = float(1)
      .sub(on.div(r.max(0.01)))
      .sub(grain.sub(0.5).mul(0.09))
      .add(edgeOn);
    cut.assign(max(cut, before.and(place.w.greaterThan(0.01)).select(into, float(-1))));
  });
  return cut;
});

/** Cuts the open windows through a body's material, a thread of the core's light along their edges. */
export function openWindows(material: THREE.MeshStandardNodeMaterial): void {
  const into = depth().toVar();
  // Low down, a leg does not end in a rim but thins away into the air, so no hollow stump is left standing.
  const low = float(1).sub(smoothstep(1.5, 3.5, positionWorld.y));
  material.maskNode = into.lessThan(weave().mul(0.28).mul(low));
  const c = new THREE.Color(SCENE.core);
  // One thin line whatever the slant of the stone it crosses: a face lying along the cut would be lit whole.
  const line = fwidth(into).mul(1.6).clamp(0.003, 0.014);
  const edge = smoothstep(line.negate(), 0, into).mul(0.16).mul(float(1).sub(low));
  const glow = material.emissiveNode as THREE.Node<'vec3'> | null;
  const light = vec3(c.r, c.g, c.b).mul(edge);
  material.emissiveNode = (glow ? glow.add(light) : light) as unknown as THREE.Node<'vec3'>;
}
