// The modelling kernel (docs/systems/assets.md#the-kernel): make primitives, shape them (translate,
// scale, rotate, mirror, symmetric, jitter, merge), then `toMesh` gives flat normals for export.
export { hashMesh, type Mesh, toMesh, triangleCount, vertexCount } from './mesh';
export { type Axis, type AxisName, merge, PolyMesh } from './poly';
export {
  bevelBox,
  box,
  cone,
  cylinder,
  type DomeOptions,
  dome,
  earClip,
  type LatheOptions,
  lathe,
  type Point2,
  plate,
  polygonArea,
  prism,
} from './primitives';
export * from './vec';
