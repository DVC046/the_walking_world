// Inside the game canvas: counts each frame's draw calls and triangles (the shadow pass included), times
// the frames, and lets the pixel ratio fall when they run long (`governor.ts`).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three/webgpu';
import { noteFrame } from '../probe/probe-store';
import { PixelRatioGovernor } from './governor';
import { inventory } from './inventory';
import { notePerf, noteSceneReader } from './stats';

export function PerfProbe() {
  const gl = useThree((s) => s.gl) as unknown as THREE.WebGPURenderer;
  const setDpr = useThree((s) => s.setDpr);
  const get = useThree((s) => s.get);
  const governor = useMemo(() => new PixelRatioGovernor(globalThis.devicePixelRatio || 1), []);
  const second = useRef({ start: 0, frames: 0, sum: 0, worst: 0 });
  const last = useRef(0);
  const frames = useRef(0);

  useLayoutEffect(() => {
    // R3F renders outside three's animation loop, so the counts are read and reset here, once a frame.
    gl.info.autoReset = false;
    setDpr(governor.ratio);
    notePerf({ pixelRatio: governor.ratio });
  }, [gl, setDpr, governor]);

  useEffect(() => {
    noteSceneReader(() => {
      const { scene, camera } = get();
      return inventory(scene as unknown as THREE.Scene, camera as unknown as THREE.Camera);
    });
    return () => noteSceneReader(null);
  }, [get]);

  useFrame(() => {
    noteFrame();
    const now = performance.now();
    const ms = last.current ? now - last.current : 0;
    last.current = now;
    frames.current++;
    // The counts of the frame just drawn, then a clean slate for this one.
    notePerf({
      frames: frames.current,
      drawCalls: gl.info.render.drawCalls,
      triangles: gl.info.render.triangles,
    });
    gl.info.reset();
    const ratio = governor.sample(ms);
    if (ratio !== undefined) {
      setDpr(ratio);
      notePerf({ pixelRatio: ratio });
    }
    const s = second.current;
    if (ms > 0 && ms < 250) {
      s.frames++;
      s.sum += ms;
      s.worst = Math.max(s.worst, ms);
    }
    if (now - s.start >= 1000) {
      if (s.frames > 0) notePerf({ frameMs: s.sum / s.frames, worstMs: s.worst });
      second.current = { start: now, frames: 0, sum: 0, worst: 0 };
    }
  });
  return null;
}
