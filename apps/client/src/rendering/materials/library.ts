// The material library (docs/systems/client.md#materials): one TSL material per slot, built once on the
// looks in `looks.ts` and shared by every canvas (the title and the game). A glow slot's light is one
// uniform the game drives (`glow(slot).value`: 0 out, 1 full, above 1 a flare), so a hundred Hollow eyes
// stay one material and one draw per batch. A model names slots, never colours: `dress` swaps the
// placeholder materials of a loaded `.glb` (named by slot, tools/assetkit/src/glb.ts) for the library's.
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import { attribute, clamp, color, float, select, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type GlowSlot, isGlow, SLOT_LOOKS } from './looks';

export interface MaterialLibrary {
  get(slot: MaterialSlot): THREE.MeshStandardNodeMaterial;
  /** The uniform that lights a glow slot. */
  glow(slot: GlowSlot): { value: number };
  /** Gives every mesh under `root` the library's material for the slot its material is named after. */
  dress(root: THREE.Object3D): void;
}

/**
 * A slot's material on its looks, with its own light (`level`: a glow slot's, null for the rest). The library holds
 * one per slot; an actor that lights one part alone (the Maw's weak points, card M3.C2) makes its own.
 */
export function slotMaterial(slot: MaterialSlot): {
  material: THREE.MeshStandardNodeMaterial;
  level: { value: number } | null;
} {
  const look = SLOT_LOOKS[slot];
  const material = new THREE.MeshStandardNodeMaterial({
    name: slot,
    flatShading: true,
    roughness: look.roughness,
    metalness: look.metalness,
  });
  if (!(isGlow(slot) && look.emissive)) {
    material.colorNode = color(look.color);
    return { material, level: null };
  }
  const level = uniform(1);
  const dim = look.dim ?? 1;
  // The base darkens toward `dim` as the light goes out; the light scales with the level.
  material.colorNode = color(look.color).mul(
    clamp(level, 0, 1)
      .mul(1 - dim)
      .add(dim),
  );
  material.emissiveNode = color(look.emissive.color).mul(level.mul(float(look.emissive.strength)));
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
  return {
    get,
    glow: (slot) => levels.get(slot) as { value: number },
    dress(root) {
      root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const name = (mesh.material as THREE.Material | undefined)?.name;
        if (name && made.has(name as MaterialSlot)) mesh.material = get(name as MaterialSlot);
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
 * slot's own material is. `name` tells the objects apart in a trace.
 */
export function kitMaterial(name: string, lit = false): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({ name, flatShading: true });
  const look = attribute('kit', 'vec4');
  material.colorNode = look.xyz;
  material.roughnessNode = look.w;
  material.metalnessNode = attribute('metal', 'float');
  if (!lit) return material;
  const glow = attribute('glow', 'vec4');
  const dim = attribute('dim', 'float');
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
  material.colorNode = look.xyz.mul(clamp(at, 0, 1).mul(float(1).sub(dim)).add(dim));
  material.emissiveNode = glow.xyz.mul(at);
  return material;
}

const linear = new THREE.Color();

/**
 * A slot's look as `kitMaterial`'s vertex tags: its colour in the working space with its roughness, its metalness;
 * a glow slot's light (its colour by its strength, its place in `GLOW_SLOTS` from 1) and how dark it goes when out.
 */
export function kitTags(slot: MaterialSlot): {
  kit: number[];
  metal: number[];
  glow: number[];
  dim: number[];
} {
  const look = SLOT_LOOKS[slot];
  linear.setHex(look.color);
  const kit = [linear.r, linear.g, linear.b, look.roughness];
  const at = GLOW_SLOTS.indexOf(slot as GlowSlot) + 1;
  if (!look.emissive || at === 0) return { kit, metal: [look.metalness], glow: [0, 0, 0, 0], dim: [1] };
  linear.setHex(look.emissive.color).multiplyScalar(look.emissive.strength);
  return { kit, metal: [look.metalness], glow: [linear.r, linear.g, linear.b, at], dim: [look.dim ?? 1] };
}
