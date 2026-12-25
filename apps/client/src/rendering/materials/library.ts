// The material library (docs/systems/client.md#materials): one TSL material per slot, built once on the
// looks in `looks.ts` and shared by every canvas (the title and the game). A glow slot's light is one
// uniform the game drives (`glow(slot).value`: 0 out, 1 full, above 1 a flare), so a hundred Hollow eyes
// stay one material and one draw per batch. A model names slots, never colours: `dress` swaps the
// placeholder materials of a loaded `.glb` (named by slot, tools/assetkit/src/glb.ts) for the library's.
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import { attribute, clamp, color, float, uniform } from 'three/tsl';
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

/**
 * The solid slots as one material (card M5.D6): a vertex's colour, roughness and metalness are its slot's, read from
 * the `kit` (linear colour and roughness) and `metal` attributes `kitTags` gives. Many slots then draw as one object:
 * on a mid phone three's cost is per object (docs/systems/performance.md). Glow slots keep their own (their light is a
 * uniform the game drives). `name` tells the objects apart in a trace.
 */
export function kitMaterial(name: string): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({ name, flatShading: true });
  const look = attribute('kit', 'vec4');
  material.colorNode = look.xyz;
  material.roughnessNode = look.w;
  material.metalnessNode = attribute('metal', 'float');
  return material;
}

const linear = new THREE.Color();

/** A solid slot's look as `kitMaterial`'s vertex tags: its colour in the working space with its roughness, and its metalness. */
export function kitTags(slot: MaterialSlot): { kit: number[]; metal: number[] } {
  const look = SLOT_LOOKS[slot];
  linear.setHex(look.color);
  return { kit: [linear.r, linear.g, linear.b, look.roughness], metal: [look.metalness] };
}
