// The material library (docs/systems/client.md#materials): one TSL material per slot, built once on the
// looks in `looks.ts` and shared by every canvas (the title and the game). A glow slot's light is one
// uniform the game drives (`glow(slot).value`: 0 out, 1 full, above 1 a flare), so a hundred Hollow eyes
// stay one material and one draw per batch. A model names slots, never colours: `dress` swaps the
// placeholder materials of a loaded `.glb` (named by slot, tools/assetkit/src/glb.ts) for the library's. An imported
// rework's slots carry its texture (ADR 0027, card M5.C10): drawn with it as their colour, on the slot's roughness and
// light, shaded smooth on the draft's creased normals.
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import {
  attribute,
  clamp,
  color,
  float,
  luminance,
  mix,
  normalMap,
  normalView,
  positionGeometry,
  positionViewDirection,
  select,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { noiseMap } from '../effects/light';
import { SCENE } from '../palette';
import { type GlowSlot, isGlow, SLOT_LOOKS } from './looks';

export interface MaterialLibrary {
  get(slot: MaterialSlot): THREE.MeshStandardNodeMaterial;
  /** The slot drawn with an imported model's texture (`get` without one), made once a texture; a glow on its uniform. `mended`: its mesh carries `_mend`. */
  textured(slot: MaterialSlot, map: THREE.Texture | null, mended?: boolean): THREE.MeshStandardNodeMaterial;
  /** The uniform that lights a glow slot. */
  glow(slot: GlowSlot): { value: number };
  /** Gives every mesh under `root` the library's material for the slot its material is named after (and its texture). */
  dress(root: THREE.Object3D): void;
}

/** An imported model's texture its material carries (the glb's `map`, or the library's own), null for one from code. */
export function mapOf(material: THREE.Material | THREE.Material[] | undefined | null): THREE.Texture | null {
  const m = (Array.isArray(material) ? material[0] : material) as THREE.MeshStandardMaterial | undefined;
  return m?.map ?? (m?.userData.map as THREE.Texture | undefined) ?? null;
}

/** A carved rework's normal map, by the texture it goes with (docs/systems/reworks.md#carving). */
const reliefs = new WeakMap<THREE.Texture, THREE.Texture>();

/** Keeps the normal maps of a loaded model for the materials that draw with its texture. */
export function keepReliefs(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.map && m.normalMap) reliefs.set(m.map, m.normalMap);
  });
}

/** The draft's carving on a material that draws with `map`, when the model was carved. */
function carveLight(material: THREE.MeshStandardNodeMaterial, map: THREE.Texture | null): void {
  const relief = map && reliefs.get(map);
  if (relief) material.normalNode = normalMap(texture(relief)) as unknown as THREE.Node<'vec3'>;
}

/**
 * Notes the texture a material draws with, out of sight of `clone`: three copies `userData` through JSON, and a texture
 * in it is encoded to a PNG each time (seconds of a map's load, once a Hollow kind).
 */
function carry(material: THREE.Material, map: THREE.Texture): void {
  Object.defineProperty(material.userData, 'map', { value: map, enumerable: false });
}

/**
 * A slot's material on its looks, with its own light (`level`: a glow slot's, null for the rest; `shared`: one
 * already made). The library holds one per slot; an actor that lights one part alone (the Maw's weak points, card
 * M3.C2) makes its own. With `map`, the texture is its colour (an imported rework, card M5.C10), shaded smooth.
 */
export function slotMaterial(
  slot: MaterialSlot,
  map: THREE.Texture | null = null,
  shared?: { value: number },
  mended = false,
): {
  material: THREE.MeshStandardNodeMaterial;
  level: { value: number } | null;
} {
  const look = SLOT_LOOKS[slot];
  const material = new THREE.MeshStandardNodeMaterial({
    name: slot,
    flatShading: !map,
    roughness: look.roughness,
    metalness: look.metalness,
  });
  // Where a rework's paint was torn, its corners' own colours (`_mend`, tools/pipeline/src/mend.ts).
  const mend = attribute('_mend', 'vec4');
  const paint = map && (mended ? mix(texture(map).rgb, mend.xyz, mend.w) : texture(map).rgb);
  const base = paint ?? color(look.color);
  if (map) carry(material, map);
  carveLight(material, map);
  if (!(isGlow(slot) && look.emissive)) {
    material.colorNode = base;
    return { material, level: null };
  }
  // The library's own uniform when shared (a textured copy lights with its slot), as `kitMaterial` reads it.
  const level = (shared ?? uniform(1)) as unknown as THREE.Node<'float'> & { value: number };
  const dim = look.dim ?? 1;
  // The base darkens toward `dim` as the light goes out; the light scales with the level.
  material.colorNode = base.mul(
    clamp(level, 0, 1)
      .mul(1 - dim)
      .add(dim),
  );
  // A texture's glow keeps its own hue (the draft's amber cracks), at the slot's strength.
  material.emissiveNode = (map ? base : color(look.emissive.color)).mul(
    level.mul(float(look.emissive.strength)),
  );
  return { material, level };
}

function build(): MaterialLibrary {
  const made = new Map<MaterialSlot, THREE.MeshStandardNodeMaterial>();
  const levels = new Map<GlowSlot, { value: number }>();
  for (const slot of MATERIAL_SLOTS) {
    const { material, level } = slotMaterial(slot);
    if (level && isGlow(slot)) levels.set(slot, level);
    made.set(slot, material);
  }
  const get = (slot: MaterialSlot) => made.get(slot) as THREE.MeshStandardNodeMaterial;
  const withMap = new WeakMap<THREE.Texture, Map<string, THREE.MeshStandardNodeMaterial>>();
  const textured = (slot: MaterialSlot, map: THREE.Texture | null, mended = false) => {
    if (!map) return get(slot);
    const bySlot = withMap.get(map) ?? new Map<string, THREE.MeshStandardNodeMaterial>();
    const key = mended ? `${slot}+mended` : slot;
    withMap.set(map, bySlot);
    let material = bySlot.get(key);
    if (!material) {
      material = slotMaterial(slot, map, isGlow(slot) ? levels.get(slot) : undefined, mended).material;
      bySlot.set(key, material);
    }
    return material;
  };
  return {
    get,
    textured,
    glow: (slot) => levels.get(slot) as { value: number },
    dress(root) {
      root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const name = (mesh.material as THREE.Material | undefined)?.name;
        if (name && made.has(name as MaterialSlot))
          mesh.material = textured(
            name as MaterialSlot,
            mapOf(mesh.material),
            mesh.geometry.hasAttribute('_mend'),
          );
      });
    },
  };
}

let library: MaterialLibrary | undefined;

/** The library, built on first use (inside the lazy 3D chunk). */
export function materials(): MaterialLibrary {
  library ??= build();
  return library;
}

/** The glow slots in their order: a lit kit vertex names its slot's light by its place here, from 1 (0: none). */
const GLOW_SLOTS = MATERIAL_SLOTS.filter(isGlow);

/**
 * The slots as one material (card M5.D6): a vertex's colour, roughness and metalness are its slot's, read from the
 * `kit` (linear colour and roughness) and `metal` attributes `kitTags` gives. Many slots then draw as one object:
 * on a mid phone three's cost is per object (docs/systems/performance.md). `lit`: the glow slots too, from the
 * `glow` (light, its slot's place in `GLOW_SLOTS`) and `dim` attributes, each lit by its slot's uniform as the
 * slot's own material is. `name` tells the objects apart in a trace. With `map` (an imported rework's texture, card
 * M5.C10) the colour is the texel at the vertex's `uv` instead, shaded smooth on the model's own normals; one
 * material a texture, so one batch a texture.
 */
export function kitMaterial(
  name: string,
  lit = false,
  map: THREE.Texture | null = null,
): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({ name, flatShading: !map });
  const look = attribute('kit', 'vec4');
  // [metalness, dim, mended] in one buffer: a textured skinned body (uv, two skin buffers) stays within a pipeline's
  // eight. A mended vertex (a rework's torn paint, tools/pipeline/src/mend.ts) carries its colour in `kit`.
  const trim = attribute('trim', 'vec3');
  const base = map ? mix(texture(map).rgb, look.xyz, trim.z) : look.xyz;
  if (map) carry(material, map);
  carveLight(material, map);
  material.colorNode = base;
  material.roughnessNode = look.w;
  material.metalnessNode = trim.x;
  if (!lit) return material;
  const glow = attribute('glow', 'vec4');
  const dim = trim.y;
  const library = materials();
  let level: THREE.Node<'float'> = float(1);
  GLOW_SLOTS.forEach((slot, i) => {
    const own = library.glow(slot) as unknown as THREE.Node<'float'>;
    level = select(
      glow.w
        .sub(i + 1)
        .abs()
        .lessThan(0.5),
      own,
      level,
    );
  });
  const at = level.toVertexStage();
  // As `slotMaterial`: the base darkens toward `dim` as the light goes out; the light scales with the level.
  material.colorNode = base.mul(clamp(at, 0, 1).mul(float(1).sub(dim)).add(dim));
  // A texture's glow keeps its own hue, as bright as the slot's light at its brightest channel.
  material.emissiveNode = map ? base.mul(glow.x.max(glow.y).max(glow.z)).mul(at) : glow.xyz.mul(at);
  return material;
}

/** A light along a body's edge as the camera sees it: `colour` by `gain`, tighter with `power`. */
/**
 * A great Hollow's hide: its draft paints flesh and bone the one brown, and from above it was one lump. The flesh goes
 * dark and cold, the skull and the spines stay pale on it, a violet edge parts it from the ground.
 */
export function hide(material: THREE.MeshStandardNodeMaterial): void {
  const paint = material.colorNode as THREE.Node<'vec3'> | null;
  if (!paint) return;
  const l = luminance(paint);
  const bone = smoothstep(0.1, 0.24, l);
  const flesh = mix(vec3(l), paint, 0.45).mul(vec3(0.42, 0.38, 0.5));
  const pale = mix(vec3(l), paint, 0.6).mul(vec3(1.5, 1.44, 1.34));
  material.colorNode = mix(flesh, pale, bone) as unknown as THREE.Node<'vec3'>;
  const edge = rim(SCENE.hollow, 0.5, 2.4);
  const glow = material.emissiveNode as THREE.Node<'vec3'> | null;
  material.emissiveNode = (glow ? glow.add(edge) : edge) as unknown as THREE.Node<'vec3'>;
}

export function rim(colour: number, gain: number, power: number): THREE.Node<'vec3'> {
  const c = new THREE.Color(colour);
  const edge = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)).pow(power);
  return vec3(c.r, c.g, c.b).mul(edge).mul(gain) as unknown as THREE.Node<'vec3'>;
}

/**
 * The Wayfarer's own light (docs/game/11-art-direction.md#silhouettes: the brightest small shape near the centre): its
 * cloth lifted off the ash and a warm edge all round it.
 */
export function heroLight(material: THREE.MeshStandardNodeMaterial): void {
  const base = material.colorNode as THREE.Node<'vec3'> | null;
  const glow = material.emissiveNode as THREE.Node<'vec3'> | null;
  // Cloth: light on the shoulders falling to a dark hem, its folds and its dirt deeper than the draft paints them.
  const at = positionGeometry;
  const weaveOf = texture(noiseMap(), vec2(at.x.mul(1.3).add(at.z.mul(0.7)), at.y.mul(0.35))).r;
  // The draft's tan held toward the palette's cloth, its own light and dark drawn further apart.
  const l = base ? luminance(base) : float(0);
  const cloth = new THREE.Color(SCENE.cloth);
  const tan = vec3(cloth.r, cloth.g, cloth.b).mul(l.div(0.3).pow(1.35));
  // Only the light cloth is drawn to it: the hood's dark, the belt and the boots keep the draft's own.
  const light = smoothstep(0.05, 0.2, l);
  if (base)
    material.colorNode = mix(base.mul(0.8), mix(base, tan, 0.5).mul(1.25), light)
      .mul(mix(float(0.75), float(1.7), smoothstep(0.2, 1.3, at.y)))
      .mul(mix(float(0.7), float(1.2), weaveOf)) as unknown as THREE.Node<'vec3'>;
  // The Resonator on the chest, and its light through the cloak between the shoulders, where the camera mostly looks.
  const teal = new THREE.Color(SCENE.resonator);
  const spot = (x: number, y: number, z: number, r: number) =>
    float(1)
      .sub(
        at
          .sub(vec3(x, y, z))
          .length()
          .div(r),
      )
      .clamp(0, 1)
      .pow(1.6);
  const heart = spot(0.03, 1.13, 0.2, 0.17).add(spot(0.03, 1.12, -0.2, 0.15));
  const edge = rim(SCENE.amberSun, 0.3, 3.2).add(vec3(teal.r, teal.g, teal.b).mul(heart).mul(3));
  material.emissiveNode = glow ? glow.add(edge) : edge;
}

const linear = new THREE.Color();

/**
 * A slot's look as `kitMaterial`'s vertex tags: its colour in the working space with its roughness, its metalness;
 * a glow slot's light (its colour by its strength, its place in `GLOW_SLOTS` from 1) and how dark it goes when out.
 */
export function kitTags(slot: MaterialSlot): {
  kit: number[];
  trim: number[];
  glow: number[];
} {
  const look = SLOT_LOOKS[slot];
  linear.setHex(look.color);
  const kit = [linear.r, linear.g, linear.b, look.roughness];
  const at = GLOW_SLOTS.indexOf(slot as GlowSlot) + 1;
  if (!look.emissive || at === 0) return { kit, trim: [look.metalness, 1, 0], glow: [0, 0, 0, 0] };
  linear.setHex(look.emissive.color).multiplyScalar(look.emissive.strength);
  return { kit, trim: [look.metalness, look.dim ?? 1, 0], glow: [linear.r, linear.g, linear.b, at] };
}
