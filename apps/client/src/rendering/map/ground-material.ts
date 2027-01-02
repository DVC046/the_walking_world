// The ground's material (docs/systems/terrain.md#the-material): the relief (`relief.ts`) painted with three baked surfaces
// (`pnpm ground`, public/art/ground): flagstones where the road runs, ash round them and in their joints (the higher of
// the two shows, so a slab's edge comes out of the ash and never fades), rock on what is steep, read from the side its
// face looks to. Over them what does not repeat: broad stains, the sun's cloud shadows crossing, dust running low before
// the wind; and the light two bodies throw on the ground, the Wayfarer's Resonator and the colossus's core (`pools`).
import {
  attribute,
  cameraViewMatrix,
  cross,
  dFdx,
  dFdy,
  float,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import { tracked } from './models';

const BASE = '/art/ground/';
/** The tiles' sides in m, as they are baked (tools/pipeline/src/ground/bake.ts). */
const METRES = { flagstone: 6, ash: 7, rock: 5 } as const;
/** The cliffs' face: a strip as high as a cliff, going round (tools/pipeline/src/ground/cliff-face.ts). */
const FACE = { long: 6, high: 3.05 } as const;

function load(name: string, colour: boolean): Promise<THREE.Texture> {
  return tracked(
    new THREE.TextureLoader().loadAsync(`${BASE}${name}.webp`).then((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.flipY = false;
      t.anisotropy = 4;
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    }),
  );
}

/** What moves on the ground, driven each frame (`Terrain.tsx`, `pools.ts`). */
export const groundUniforms = {
  /** Seconds the air has moved. */
  time: uniform(0),
  /** What the dust is coloured like: the sky's haze. */
  dust: uniform(new THREE.Color(SCENE.haze)),
  wayfarer: uniform(new THREE.Vector3(0, 0, 0)),
  core: uniform(new THREE.Vector3(0, 0, 0)),
};

/** A light's pool on the ground: where it stands and how strong (0: none). */
export function setPool(which: 'wayfarer' | 'core', x: number, z: number, strength: number): void {
  groundUniforms[which].value.set(x, z, strength);
}

let made: Promise<THREE.MeshStandardNodeMaterial> | null = null;

/** The material, its textures loaded once for the page. */
export function groundMaterial(): Promise<THREE.MeshStandardNodeMaterial> {
  made ??= Promise.all([
    load('flagstone', true),
    load('flagstone_nh', false),
    load('ash', true),
    load('ash_nh', false),
    load('rock', true),
    load('cliff', true),
    load('cliff_nh', false),
    load('noise', false),
  ])
    .then(build)
    .catch((e) => {
      made = null;
      throw e;
    });
  return made;
}

function build(maps: THREE.Texture[]): THREE.MeshStandardNodeMaterial {
  const [stoneC, stoneN, ashC, ashN, rockC, faceC, faceN, noiseT] = maps as [
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
  ];
  const u = groundUniforms;
  const surf = attribute('surf', 'vec4');
  const [road, deep, drift, open] = [surf.x, surf.y, surf.z, surf.w];
  const p = positionWorld;
  const flatUv = p.xz;

  const stain = texture(noiseT, flatUv.div(37)).r;
  const patch = texture(noiseT, flatUv.yx.div(13.7)).r;

  // The open ground: slabs and ash, the higher of the two on top. The road's edge is ragged: slabs lost to the ash.
  const stone = texture(stoneC, flatUv.div(METRES.flagstone));
  const stoneNh = texture(stoneN, flatUv.div(METRES.flagstone));
  const dustC = texture(ashC, flatUv.div(METRES.ash));
  const dustNh = texture(ashN, flatUv.div(METRES.ash));
  const buried = road.mul(1.75).sub(patch.mul(0.8)).sub(stain.mul(0.22));
  const stoneTop = stoneNh.z.mul(0.55).add(buried);
  const ashTop = dustNh.z.mul(0.28).add(0.62);
  const paved = smoothstep(-0.07, 0.07, stoneTop.sub(ashTop));
  const groundC = mix(
    dustC.rgb.mul(vec3(0.98, 1.13, 1.22)).mul(mix(float(0.82), float(1.32), stain)),
    stone.rgb.mul(0.98),
    paved,
  );
  const groundN = mix(dustNh.xy, stoneNh.xy, paved).mul(2).sub(1);
  // Drifts: paler, smoother ash.
  const sandC = mix(groundC, vec3(0.2, 0.172, 0.158), drift.mul(0.55));
  const sandN = groundN.mul(float(1).sub(drift.mul(0.55)));

  // The rock on what is steep, by the side it looks to; a facet's own plane mixed in, so it breaks as stone does.
  const face = cross(dFdx(p), dFdy(p)).normalize().toVar();
  const up = face.mul(face.y.sign());
  const n = normalWorldGeometry;
  const ax = n.x.abs().pow(3);
  const az = n.z.abs().pow(3);
  const wx = ax.div(ax.add(az).add(1e-4));
  // The beds rise and fall along a wall, so that no two stretches of it stand alike.
  const high = float(1).sub(p.y.add(patch.sub(0.5).mul(0.5)).div(FACE.high));
  const uvX = vec2(p.z.add(p.x.mul(0.37)).div(FACE.long), high);
  const uvZ = vec2(p.x.add(p.z.mul(0.37)).div(FACE.long), high);
  const rockCol = mix(texture(faceC, uvZ).rgb, texture(faceC, uvX).rgb, wx).mul(vec3(1.06, 0.95, 0.87));
  const rx = texture(faceN, uvX).xyz;
  const rz = texture(faceN, uvZ).xyz;
  const bx = rx.xy.mul(2).sub(1);
  const bz = rz.xy.mul(2).sub(1);
  const rockBend = mix(vec3(bz.x, bz.y.negate(), 0), vec3(0, bx.y.negate(), bx.x), wx);
  const inRock = smoothstep(0, 0.12, deep);
  const steep = inRock.mul(
    float(1).sub(smoothstep(0.62, 0.86, mix(up.y, n.y, 0.5).add(dustNh.z.sub(0.5).mul(0.25)))),
  );

  // The plateau falls into its own shade: the way is where the light is.
  const inland = smoothstep(0.5, 3, deep);
  // Its bare rock shows through the ash in patches.
  const bare = texture(rockC, flatUv.div(METRES.rock * 1.7)).rgb.mul(0.95);
  const worn = smoothstep(0.42, 0.62, patch.mul(0.6).add(stain.mul(0.45))).mul(inland);
  const topC = mix(sandC, bare, worn.mul(0.85)).mul(mix(float(0.96), float(0.68), inland));
  const wallC = rockCol.mul(mix(float(0.78), float(1.12), smoothstep(0, 2.6, p.y)));
  let colour = mix(topC, wallC, steep) as unknown as THREE.Node<'vec3'>;

  // Cloud shadows crossing slowly, and dust low before the wind.
  const cloud = texture(noiseT, flatUv.div(52).add(vec2(u.time.mul(0.011), u.time.mul(0.007)))).g;
  colour = colour.mul(mix(float(0.66), float(1.1), smoothstep(0.2, 0.75, cloud)));
  const blown = vec2(flatUv.x.mul(0.8).add(flatUv.y.mul(0.6)), flatUv.y.mul(0.8).sub(flatUv.x.mul(0.6)));
  const gust = texture(noiseT, blown.div(vec2(26, 17)).sub(vec2(u.time.mul(0.045), u.time.mul(0.004)))).b;
  const veil = smoothstep(0.45, 1, gust)
    .mul(0.3)
    .mul(float(1).sub(smoothstep(0.6, 2.4, p.y)));

  const material = new THREE.MeshStandardNodeMaterial({ name: 'ground', metalness: 0 });
  material.colorNode = mix(
    colour,
    mix(vec3(0.17, 0.15, 0.145), vec3(u.dust.r, u.dust.g, u.dust.b), 0.35).mul(1.25),
    veil,
  );
  material.roughnessNode = mix(float(0.97), float(0.84), paved.mul(float(1).sub(inRock)));
  material.aoNode = open;
  const flatN = vec3(n.x.add(sandN.x.mul(0.95)), n.y, n.z.add(sandN.y.mul(0.95)));
  const stands = float(1).sub(rockBend.dot(rockBend)).max(0.05).sqrt();
  const wallN = mix(n, up, 0.25).normalize().mul(stands).add(rockBend);
  const bent = mix(flatN, wallN, steep).normalize();
  material.normalNode = bent.transformDirection(cameraViewMatrix);

  const pool = (at: typeof u.core, reach: number, colourOf: number, gain: number) => {
    const c = new THREE.Color(colourOf);
    const d = p.xz.sub(at.xy).length().div(reach);
    const fall = float(1).sub(d.clamp(0, 1)).pow(2.2);
    return colour
      .mul(vec3(c.r, c.g, c.b))
      .mul(fall)
      .mul(at.z)
      .mul(gain);
  };
  material.emissiveNode = pool(u.wayfarer, 3.6, SCENE.energy, 2.2).add(pool(u.core, 9, SCENE.core, 1.5));
  return material;
}
