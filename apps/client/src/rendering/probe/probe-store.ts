// What the title's renderer probe found (docs/adr/0007-webgpu-renderer-and-tsl.md):
// which backend three's WebGPURenderer got, and how many frames it drew. No three.js import here:
// the title reads this, and three stays in the lazy chunk.
import { create } from 'zustand';

export type Backend = 'pending' | 'webgpu' | 'webgl2' | 'none';

export const useProbe = create<{ backend: Backend }>(() => ({ backend: 'pending' }));

export function setBackend(backend: Backend): void {
  useProbe.setState({ backend });
}

/** `?gl=webgl2` forces the fallback (the path most phones' browsers and WebViews take today). */
export function wantsWebGL2(search: string): boolean {
  return new URLSearchParams(search).get('gl') === 'webgl2';
}

// Counted outside the store: a frame must not re-render React.
let frames = 0;
export function noteFrame(): void {
  frames++;
}
export function probeFrames(): number {
  return frames;
}
