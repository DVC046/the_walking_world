// The asset pipeline (docs/systems/assets.md#the-pipeline): Node only. `pnpm assets` builds every spec
// to `.build/assets` with `manifest.json`; `pnpm asset <id>` draws a review sheet; the Vite plugin
// serves and ships them. The manifest's types and helpers are browser-safe (`@ww/pipeline/manifest`).
export { type BuildOptions, type BuildReport, buildAssets, buildOne } from './build';
export { compressGlb } from './compress';
export { type AssetSource, discoverAssets, loadAsset, sourceFile } from './discover';
export { BODY_OF, type FitInfo, fitFrame, fitInfo, fitProblems, fittedTriangles } from './fit';
export { drawText } from './font';
export { decodePng, diffImages, encodePng, Image, mix, type Rgb } from './image';
export { LOOK_FILES, loadSheetLooks, type SheetLooks, type SlotLook } from './looks';
export * from './manifest';
export { type PipelinePaths, pipelinePaths, REPO } from './paths';
export { type NodePose, type Pose, placePoint, poseAt } from './pose';
export {
  Camera,
  drawSolid,
  Frame,
  skinJoints,
  type Tri,
  trianglesOf,
  VIEWS,
  type ViewName,
  type ViewSpec,
} from './raster';
export { MAX_SOURCE_BYTES, type ReworkReport, rework } from './rework/rework';
export { drawSheet, type SheetData } from './sheet';
export { renderState, STATE_TIMES } from './states';
export { renderTriangles, renderView, shadeOf } from './view';
export { assetsPlugin, serveModels } from './vite';
