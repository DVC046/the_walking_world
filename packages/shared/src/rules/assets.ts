// The asset contract and budgets (docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md).
// The in-house assets are simple on purpose; a detailed rework later replaces the glb behind the same
// id, so what the game relies on (size, front, origin, sockets, node and clip names) is written here and
// in each spec, and never changes with the look.

/** Metres; +Y up; +Z front; a map cell is 1 m; the origin is the footprint's centre on the ground. */
export const ASSET_CONTRACT = { up: '+Y', front: '+Z', cellSize: 1, cliffHeight: 3 } as const;

export const ASSET_CATEGORIES = [
  'colossus',
  'attachment',
  'character',
  'weapon',
  'enemy',
  'boss',
  'pickup',
  'terrain',
  'structure',
  'prop',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export interface AssetBudget {
  triangles: number;
  /** Material slots used (one draw call each per instanced batch). */
  materials: number;
}

/** The budgets of the simple in-house stage. */
export const ASSET_BUDGET: Record<AssetCategory, AssetBudget> = {
  colossus: { triangles: 6_000, materials: 8 },
  attachment: { triangles: 400, materials: 3 },
  character: { triangles: 700, materials: 5 },
  weapon: { triangles: 120, materials: 2 },
  enemy: { triangles: 500, materials: 4 },
  boss: { triangles: 2_500, materials: 5 },
  pickup: { triangles: 80, materials: 2 },
  terrain: { triangles: 200, materials: 2 },
  structure: { triangles: 1_500, materials: 4 },
  prop: { triangles: 250, materials: 2 },
};

/** What a detailed rework may cost: a phone draws the colossus, a hundred Hollow and the land at once. */
export const REWORK_BUDGET: Record<
  AssetCategory,
  { triangles: number; texture: 256 | 512 | 1024 | 2048 | 4096 }
> = {
  colossus: { triangles: 60_000, texture: 4096 },
  attachment: { triangles: 4_000, texture: 1024 },
  character: { triangles: 8_000, texture: 1024 },
  weapon: { triangles: 1_500, texture: 512 },
  enemy: { triangles: 4_000, texture: 1024 },
  boss: { triangles: 25_000, texture: 2048 },
  pickup: { triangles: 500, texture: 256 },
  terrain: { triangles: 1_500, texture: 1024 },
  structure: { triangles: 12_000, texture: 2048 },
  prop: { triangles: 1_500, texture: 512 },
};

/**
 * The material library's slots (docs/game/11-art-direction.md#the-material-slots). A model names a
 * slot, never a colour or a shader; the client owns one material per slot. A new slot is agreed
 * between lanes B and C, then added here.
 */
export const MATERIAL_SLOTS = [
  // the colossus: warm stone, living tissue, root tendons, muted gold
  'stone',
  'stone_dark',
  'tissue',
  'root',
  'gold',
  // the Wayfarer: warm neutral cloth and leather
  'cloth',
  'leather',
  'skin',
  'metal',
  // the Hollow: violet, black, sickly crimson
  'hollow_flesh',
  'hollow_shell',
  // the Ashen Marches and the ancient builders
  'ash',
  'road',
  'cliff',
  'ruin',
  'ruin_dark',
  'dead_wood',
  'dry_grass',
  'ancient_metal',
  // light the game drives (emissive, by uniform)
  'glow_energy',
  'glow_core',
  'glow_resonator',
  'glow_hollow',
  'glow_eye',
  'glow_discovery',
  'glow_ancient',
] as const;
export type MaterialSlot = (typeof MATERIAL_SLOTS)[number];

/**
 * Where attachments stand on the colossus (docs/adr/0015-one-modular-colossus.md). The model exports each
 * as an empty named node turned to its direction; an upgrade's `shows.sockets` name them, and its
 * attachment goes `on` them (tools/assetkit/src/sockets.ts).
 */
export const COLOSSUS_SOCKETS = [
  'back_1',
  'back_2',
  'back_shrine',
  'shoulder_l',
  'shoulder_r',
  'arm_l',
  'arm_r',
  'crown',
  'chest',
  'knee_l',
  'knee_r',
] as const;
export type ColossusSocket = (typeof COLOSSUS_SOCKETS)[number];

/** Where a character holds what it carries: the Wayfarer's blade goes `on` `hand_r` (M0.B3). */
export const CHARACTER_SOCKETS = ['hand_r'] as const;
export type CharacterSocket = (typeof CHARACTER_SOCKETS)[number];

/** How a named node moves on its own; declared in the spec, played by the client. */
export const MOTION_KINDS = ['spin', 'pulse', 'bob', 'slide', 'sway'] as const;
export type MotionKind = (typeof MOTION_KINDS)[number];
