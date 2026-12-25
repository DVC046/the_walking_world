// A scene's programs built before its first frame, one object at a time across frames (card M5.D6): three's
// `compileAsync` builds each object's nodes and pipeline and yields to the page between them, where a first
// `render` builds them all in one long task (~2 s at 4× CPU on the title, performance.md#the-first-load). The
// scene's lights must be in place first: a light added later rebuilds every program. The canvas holds its frame
// loop at 'never' until `onReady`.

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type * as THREE from 'three/webgpu';

export function Staged({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl) as unknown as THREE.WebGPURenderer;
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  // biome-ignore lint/correctness/useExhaustiveDependencies: built once, for the scene as first mounted
  useEffect(() => {
    let live = true;
    const done = () => {
      if (live) onReady();
    };
    // A failed build is not fatal: the first frame builds what is left, as before.
    gl.compileAsync(scene, camera).then(done, done);
    return () => {
      live = false;
    };
  }, []);
  return null;
}
