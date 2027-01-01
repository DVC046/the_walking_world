// Inside the game canvas: counts each frame's draw calls and triangles (the shadow pass included), times
// the frames, and lets the pixel ratio fall and the sun's shadow thin out when they run long (`governor.ts`).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three/webgpu';
import { noteFrame } from '../probe/probe-store';
import { FrameGovernor } from './governor';
import { inventory } from './inventory';
import { notePerf, noteSceneReader, perfStats } from './stats';

/** The rung the last game canvas stood on: the next map starts there (governor.ts). */
let settled = 0;

/** Development: `&pin` holds the top rung (screenshots compared side by side, whatever else the desk does). */
const pinned = () => import.meta.env.DEV && new URLSearchParams(location.search).has('pin');

export function PerfProbe() {
  const gl = useThree((s) => s.gl) as unknown as THREE.WebGPURenderer;
  const setDpr = useThree((s) => s.setDpr);
  const get = useThree((s) => s.get);
  const governor = useMemo(() => new FrameGovernor(globalThis.devicePixelRatio || 1, 1, settled), []);
  const second = useRef({ start: 0, frames: 0, sum: 0, worst: 0 });
  const last = useRef(0);
  const frames = useRef(0);

  useLayoutEffect(() => {
    // R3F renders outside three's animation loop, so the counts are read and reset here, once a frame.
    gl.info.autoReset = false;
    setDpr(governor.ratio);
    notePerf({ pixelRatio: governor.ratio, shadowEvery: governor.shadowEvery, bloom: governor.bloom });
    // Another canvas (the title's) draws its shadow every frame.
    return () => notePerf({ shadowEvery: 1 });
  }, [gl, setDpr, governor]);

  useEffect(() => {
    noteSceneReader((detail) => {
      const { scene, camera } = get();
      return inventory(scene as unknown as THREE.Scene, camera as unknown as THREE.Camera, detail);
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
    if (!pinned() && governor.sample(ms)) {
      settled = governor.level;
      if (governor.ratio !== perfStats().pixelRatio) setDpr(governor.ratio);
      notePerf({ pixelRatio: governor.ratio, shadowEvery: governor.shadowEvery, bloom: governor.bloom });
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
