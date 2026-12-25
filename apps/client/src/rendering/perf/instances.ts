// Shows the first `n` instances of a batch (card M5.D6, docs/systems/performance.md). On a mid phone three's cost is
// per object it renders, empty or not: a batch of no instances skips only its draw, after its uniforms, bindings and
// pipeline were readied. So an empty batch is hidden, once it has been drawn: its first frame builds its pipelines
// (the shadow's too), so none is built in the middle of a fight when it first shows.
import type * as THREE from 'three/webgpu';

/** The batches drawn at least once (their pipelines built). */
const ready = new WeakSet<THREE.Object3D>();

function readied(this: THREE.Object3D): void {
  ready.add(this);
}

/** Draws the first `n` instances of `mesh`; none: hidden once its first frame is drawn. Uploads are the caller's. */
export function showInstances(mesh: THREE.InstancedMesh, n: number): void {
  mesh.count = n;
  if (n > 0 || !ready.has(mesh)) {
    mesh.visible = true;
    if (!ready.has(mesh)) mesh.onAfterRender = readied;
    return;
  }
  mesh.visible = false;
}
