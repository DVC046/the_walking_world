// The in-house asset kit (docs/systems/assets.md, ADR 0005). It is isomorphic: no `fs`, no `path`; I/O
// belongs to tools/pipeline. The kernel makes simple low-poly shapes, `defineAsset` writes the contract
// as data, `buildAsset` builds and checks it, `toGlb` writes deterministic bytes and `readGlb` reads
// them back. Ported from underkeep's kit with card M0.B1.

export {
  ASSET_BUDGET,
  ASSET_CATEGORIES,
  ASSET_CONTRACT,
  type AssetBudget,
  type AssetCategory,
  CHARACTER_SOCKETS,
  type CharacterSocket,
  COLOSSUS_SOCKETS,
  type ColossusSocket,
  MATERIAL_SLOTS,
  type MaterialSlot,
  MOTION_KINDS,
  type MotionKind,
  REWORK_BUDGET,
} from '@ww/shared/rules/assets';
export {
  AssetBuildError,
  type AssetInfo,
  type AssetStats,
  assemble,
  type BuildOptions,
  type BuiltAsset,
  type BuiltNode,
  budgetOf,
  buildAsset,
  checkAsset,
  type MeshPart,
  MIN_FILL,
} from './build';
export {
  type BakedAnimation,
  bakeClips,
  type Channel,
  type ChannelPath,
  type ClipSpec,
  checkClips,
  EASINGS,
  type Easing,
  ease,
  eulerToQuat,
  type Key,
  MIN_GAP,
} from './clips';
export { type ReadAsset, type ReadNode, readGlb, toGlb } from './glb';
export {
  assetIO,
  type CarveSpec,
  CONTACT_BAND,
  checkImport,
  contactOf,
  type ImportedSource,
  type ImportedTexture,
  type ImportSpec,
  readSource,
  TEXTURE_SIZES,
  type TextureSize,
  withSource,
} from './imported';
export * from './kernel';
export { bakeMotion, checkMotion, MAX_PERIOD, type Motion, type MotionSpec } from './motion';
export {
  ATTACHING,
  AttachmentError,
  checkFit,
  checkOn,
  checkSockets,
  directionOf,
  type FitBody,
  type FitPart,
  fitOn,
  MAX_ON,
  type Socket,
  type SocketSpec,
  socketRotation,
} from './sockets';
export {
  type Asset,
  type AssetSpec,
  AssetSpecError,
  type BuildContext,
  defineAsset,
  MAX_VARIANTS,
  type PartOptions,
  type Parts,
  SNAKE_CASE,
} from './spec';
