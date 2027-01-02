// The game canvas (docs/systems/client.md#the-game-canvas): one lazy WebGPU canvas (WebGL 2 fallback) that
// stands the scene in the map's light and air, follows the Wayfarer with the isometric camera, measures
// its frames and lowers the pixel ratio when they run long. What it shows is its children: the session's
// map and actors (card M0.C3), or the material showcase (`/?stage`). `?perf` shows the numbers.

import { Canvas } from '@react-three/fiber';
import { type ReactNode, useMemo } from 'react';
import { FollowCamera } from '../rendering/camera/FollowCamera';
import { CameraRig, type Focus } from '../rendering/camera/rig';
import { Atmosphere } from '../rendering/materials/Atmosphere';
import type { Sky } from '../rendering/materials/sky';
import { PerfOverlay } from '../rendering/perf/PerfOverlay';
import { PerfProbe } from '../rendering/perf/PerfProbe';
import { wantsPerf } from '../rendering/perf/stats';
import { Grade } from '../rendering/post/Grade';
import { CanvasBoundary, makeRenderer } from '../rendering/probe/canvas';
import { reducedMotion } from '../settings/settings';

export interface GameCanvasProps {
  /** What the camera follows, read every frame (by reference, never through React state). */
  follow: () => Focus;
  /** The camera's motion; pass one to start colossus moments from outside. */
  rig?: CameraRig;
  sky?: Sky;
  /** Opens on the colossus's face (rendering/camera/arrival.ts); never with reduced motion. */
  arrive?: boolean;
  children?: ReactNode;
}

/** The setting or the device's preference (settings/settings.ts). */
export { reducedMotion };

export default function GameCanvas({ follow, rig, sky = 'dusk', arrive = false, children }: GameCanvasProps) {
  const still = useMemo(reducedMotion, []);
  const ownRig = useMemo(() => rig ?? new CameraRig({ reducedMotion: still }), [rig, still]);
  const perf = useMemo(() => wantsPerf(location.search), []);
  return (
    <div className="ww-game-canvas">
      <CanvasBoundary>
        <Canvas
          // The pixel ratio is the probe's to set (it falls when frames run long).
          dpr={1}
          shadows="percentage"
          gl={(props) => makeRenderer(props, { alpha: false })}
        >
          {/* The camera moves first: the light, the fog and the motes follow where it looks. */}
          <FollowCamera rig={ownRig} follow={follow} arrive={arrive && !still} />
          <Atmosphere sky={sky} still={still} />
          <PerfProbe />
          <Grade sky={sky} />
          {children}
        </Canvas>
      </CanvasBoundary>
      {perf ? <PerfOverlay /> : null}
    </div>
  );
}
