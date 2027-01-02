// Cut stone on what is built in code (docs/systems/terrain.md#masonry): courses of blocks worked out at the model at
// rest from the side each face looks to, a tone of its own a block, the joints dark with a lit lip under them, streaks
// run down the walls and ash lying on what looks up. Metal and light keep their own look (the kit's `trim`, `glow`).
import {
  attribute,
  float,
  floor,
  fract,
  luminance,
  mix,
  normalGeometry,
  normalWorld,
  positionGeometry,
  select,
  sin,
  smoothstep,
  texture,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { noiseMap, stir } from '../effects/light';
import { SCENE } from '../palette';
import { mapOf } from './library';
import { livingStone } from './living-stone';

type Num = THREE.Node<'float'>;
type Colour = THREE.Node<'vec3'>;

const rgb = (hex: number) => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};
const hash = (v: THREE.Node<'vec2'>): Num =>
  fract(sin(v.x.mul(127.1).add(v.y.mul(311.7))).mul(43758.5453)) as unknown as Num;

/** A block's course and length, in m. */
const COURSE = 0.52;
const BLOCK = 1.05;

/**
 * The stone of a kit material without a texture, laid in courses. `lit`: the material carries `glow` too; `size`: its
 * blocks against a house's (a fortress is built of greater ones).
 */
export function masonry(material: THREE.MeshStandardNodeMaterial, lit: boolean, size = 1): void {
  const course = COURSE * size;
  const length = BLOCK * size;
  const base = material.colorNode as Colour | null;
  if (!base) return;
  const p = positionGeometry;
  const n = normalGeometry.abs();
  const flat = n.y.greaterThan(0.72);
  const face = select(flat, p.xz, select(n.x.greaterThan(n.z), p.zy, p.xy)) as unknown as THREE.Node<'vec2'>;
  const broad = texture(noiseMap(), face.div(5.3)).r;
  const fine = texture(noiseMap(), face.div(0.9)).g;
  const run = texture(noiseMap(), vec2(face.x.div(1.7), face.y.div(9))).b;

  const v = face.y.div(course);
  const row = floor(v);
  const u = face.x.div(length).add(hash(vec2(row, 3.7)));
  const block = vec2(floor(u), row);
  const fx = fract(u);
  const fy = fract(v);
  // Each block's edge chipped by the noise.
  const chip = fine.sub(0.5).mul(0.05);
  const dx = fx.min(float(1).sub(fx)).mul(length).add(chip);
  const dy = fy.min(float(1).sub(fy)).mul(course).add(chip);
  const joint = float(1).sub(smoothstep(0.012, 0.045, dx.min(dy)));
  const lip = smoothstep(0.86, 0.95, fy).mul(float(1).sub(joint));
  const tone = mix(float(0.8), float(1.18), hash(block as unknown as THREE.Node<'vec2'>));
  const stone = base
    .mul(tone)
    .mul(mix(float(0.82), float(1.15), fine))
    .mul(mix(float(0.7), float(1.15), broad))
    .mul(mix(float(0.62), float(1.1), smoothstep(0.25, 0.6, run)))
    .mul(float(1).add(lip.mul(0.35)))
    .mul(float(1).sub(joint.mul(0.68)));
  const ash = smoothstep(0.6, 0.95, normalWorld.y.add(broad.sub(0.5).mul(0.5))).mul(0.55);
  const built = mix(stone, rgb(SCENE.ash).mul(1.15), ash);
  const metal = attribute('trim', 'vec3').x.greaterThan(0.2);
  const own = lit ? metal.or(attribute('glow', 'vec4').w.greaterThan(0.5)) : metal;
  material.colorNode = select(own, base.mul(mix(float(0.7), float(1.2), fine)), built) as unknown as Colour;
}

/**
 * Broken rock without a texture (boulders, rubble), where it lies at `p`: grain and broad stains, seams of darker
 * strata, hairline cracks, ash caught on what looks up, the foot dark where it meets the ground.
 */
export function weathered(base: Colour, p: Colour): Colour {
  const side = vec2(p.x.add(p.z.mul(0.6)), p.y.add(p.x.mul(0.22)));
  const broad = texture(noiseMap(), p.xz.add(p.y.mul(0.5)).div(3.7)).r;
  const fine = texture(noiseMap(), vec2(side.x.div(0.62), side.y.div(0.5))).g;
  const strata = texture(noiseMap(), vec2(side.x.div(6), side.y.div(0.85))).b;
  const vein = texture(noiseMap(), vec2(p.x.sub(p.z).div(1.9), p.y.add(p.z.mul(0.4)).div(1.5))).r;
  const crack = float(1).sub(smoothstep(0.004, 0.022, vein.sub(0.5).abs()));
  const stone = base
    .mul(mix(float(0.62), float(1.3), fine))
    .mul(mix(float(0.7), float(1.2), broad))
    .mul(mix(float(0.68), float(1.12), smoothstep(0.3, 0.6, strata)))
    .mul(float(1).sub(crack.mul(0.55)));
  const ash = smoothstep(0.62, 0.98, normalWorld.y.add(fine.sub(0.5).mul(0.5))).mul(0.6);
  return mix(stone, rgb(SCENE.ash).mul(mix(float(0.8), float(1.2), broad)), ash) as unknown as Colour;
}

/** The size of the stones of the temple on the giant's back, against a house's. */
const TEMPLE = 0.62;

/** The giant's materials: its drafted body alive, what is built onto it in code (the temple) laid in stones. */
export function giantStone(material: THREE.MeshStandardNodeMaterial): void {
  if (mapOf(material)) livingStone(material);
  else {
    masonry(material, true, TEMPLE);
    // Older and colder than the ruins on the road, moss in tufts on what looks up.
    const p = positionGeometry;
    const broad = texture(noiseMap(), vec2(p.x.add(p.y), p.z.sub(p.y.mul(0.6))).div(2.3)).r;
    const speck = texture(noiseMap(), p.xz.div(0.5)).g;
    const tuft = smoothstep(0.5, 0.75, broad.mul(0.7).add(speck.mul(0.4)))
      .mul(smoothstep(0.35, 0.9, normalWorld.y))
      .mul(0.75);
    material.colorNode = mix(
      (material.colorNode as Colour).mul(vec3(1.02, 1.12, 1.2)),
      rgb(SCENE.mossDry).mul(mix(float(0.45), float(1.1), speck)),
      tuft,
    ) as unknown as Colour;
  }
}

/** A statue's stone: the paint of the body it is carved after, without its colours, weathered and ashen. */
export function carved(material: THREE.MeshStandardNodeMaterial): void {
  const paint = material.colorNode as Colour | null;
  if (!paint) return;
  const p = positionGeometry;
  const broad = texture(noiseMap(), vec2(p.x.add(p.y.mul(0.4)), p.z.sub(p.y.mul(0.7))).div(3.1)).r;
  const fine = texture(noiseMap(), vec2(p.x.add(p.z), p.y.add(p.z.mul(0.5))).div(0.7)).g;
  // Streaks run down what stands; on a level face they would be stripes.
  const level = smoothstep(0.45, 0.8, normalWorld.y);
  const run = mix(texture(noiseMap(), vec2(p.x.add(p.z).div(1.1), p.y.div(7))).b, float(0.5), level);
  const l = luminance(paint).clamp(0.02, 0.3).div(0.3).pow(0.7);
  const stone = rgb(SCENE.ruin)
    .mul(mix(float(0.35), float(1.25), l))
    .mul(mix(float(0.7), float(1.2), fine))
    .mul(mix(float(0.65), float(1.1), smoothstep(0.25, 0.6, run)));
  const up = smoothstep(0.55, 1, normalWorld.y.add(broad.sub(0.5).mul(0.7)));
  // Moss only in tufts where the damp holds: a whole green plinth reads as paint.
  const tuft = smoothstep(0.56, 0.72, broad.mul(0.65).add(fine.mul(0.42)));
  const cover = mix(rgb(SCENE.ash).mul(1.1), rgb(SCENE.mossDry).mul(0.62), tuft.mul(0.4));
  material.colorNode = mix(stone, cover, up.mul(0.62)) as unknown as Colour;
  material.emissiveNode = vec3(0) as unknown as Colour;
}

/**
 * What stands built, whole: what is modelled in code is laid in courses (`masonry`); what is carved from its draft keeps
 * its paint, darkened in broad stains, ash on what looks up, and the Hollow's violet burning in its cracks.
 */
export function builtStone(material: THREE.MeshStandardNodeMaterial, size = 1): void {
  const paint = mapOf(material) ? (material.colorNode as Colour | null) : null;
  if (!paint) {
    masonry(material, true, size);
    return;
  }
  const p = positionGeometry;
  const broad = texture(noiseMap(), vec2(p.x.add(p.z.mul(0.5)), p.y.add(p.z.mul(0.4))).div(6.1)).r;
  const fine = texture(noiseMap(), vec2(p.x.add(p.z), p.y.sub(p.x.mul(0.3))).div(0.8)).g;
  const violet = smoothstep(0.012, 0.08, paint.b.sub(paint.g.mul(1.25)));
  const ash = smoothstep(0.6, 0.95, normalWorld.y.add(broad.sub(0.5).mul(0.5))).mul(0.5);
  const stone = paint.mul(mix(float(0.75), float(1.3), broad)).mul(mix(float(0.85), float(1.12), fine));
  material.colorNode = mix(stone, rgb(SCENE.ash), ash.mul(float(1).sub(violet))) as unknown as Colour;
  // The light runs along the cracks in slow waves, never all at once.
  const wave = sin(stir.mul(0.9).add(p.y.mul(0.55)).add(p.x.mul(0.35)))
    .mul(0.35)
    .add(0.75);
  material.emissiveNode = rgb(SCENE.hollow)
    .mul(violet)
    .mul(wave)
    .mul(float(0.6).add(luminance(paint).mul(6)))
    .mul(1.6) as unknown as Colour;
}
