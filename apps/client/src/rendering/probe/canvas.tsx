// What every 3D canvas shares (ADR 0007): three's WebGPURenderer, falling back to WebGL 2 (`?gl=webgl2`
// forces it), which names its backend to the probe; and a boundary that shows the screen without its scene
// when a device has no usable 3D context. Inside the lazy 3D chunk.
import { extend } from '@react-three/fiber';
import { Component, type ReactNode } from 'react';
import * as THREE from 'three/webgpu';
import { setBackend, wantsWebGL2 } from './probe-store';

// JSX elements (`<mesh>`, `<hemisphereLight>`…) make three/webgpu's classes, the ones its renderer knows.
extend(THREE as unknown as Parameters<typeof extend>[0]);

/** For R3F's `gl` prop. */
export async function makeRenderer(
  props: unknown,
  options: { alpha: boolean },
): Promise<THREE.WebGPURenderer> {
  const renderer = new THREE.WebGPURenderer({
    ...(props as object),
    antialias: true,
    alpha: options.alpha,
    forceWebGL: wantsWebGL2(location.search),
  });
  await renderer.init();
  const webgpu = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  setBackend(webgpu ? 'webgpu' : 'webgl2');
  return renderer;
}

export class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    setBackend('none');
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
