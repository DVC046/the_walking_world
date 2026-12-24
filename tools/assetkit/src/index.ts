// The in-house asset kit (docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md). It is
// isomorphic: no `fs`, no `path`; I/O belongs to tools/pipeline. The modelling kernel, the spec, the
// slots and the glb export are ported from Verdant Crown with card M0.B1, clips with M0.B3. Until then
// the kit is its contract: the frame, the budgets and the slots every asset is built against.

export {
  ASSET_BUDGET,
  ASSET_CATEGORIES,
  ASSET_CONTRACT,
  type AssetBudget,
  type AssetCategory,
  MATERIAL_SLOTS,
  type MaterialSlot,
  MOTION_KINDS,
  type MotionKind,
  REWORK_BUDGET,
} from '@ww/shared/rules/assets';
