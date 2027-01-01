// A scene off the map (the rest, the sanctuary, the story) in the game's own light, air, ground and grade
// (docs/systems/terrain.md#the-clearing). Its children stand about the clearing's middle; the camera adds `CENTRE`.
import { useFrame } from '@react-three/fiber';
import { type ReactNode, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { skinBySlot } from '../../game/merge';
import { stir } from '../effects/light';
import { Ground } from '../map/Ground';
import { actorModel } from '../map/models';
import { Atmosphere } from '../materials/Atmosphere';
import { heroLight } from '../materials/library';
import { livingStone } from '../materials/living-stone';
import { masonry } from '../materials/masonry';
import type { Sky } from '../materials/sky';
import { Grade } from '../post/Grade';
import { type ClearingLook, clearing, MIDDLE } from './layout';
import { SkyDome } from './SkyDome';

/** How deep the giant at rest lies in the ash, in m: its folded arms come down on it. */
export const SUNK = 1.55;

/** Where the scene's origin stands in the clearing. */
export const CENTRE = new THREE.Vector3(MIDDLE, 0, MIDDLE);

/** The sun low on the right of these scenes' cameras, and where its light lies on the horizon, farther into view. */
const SUN = [0.3, 0.62, -1.1] as const;
const GLOW = new THREE.Vector3(-1, 0, -0.75);

const LOW = { x: MIDDLE, z: MIDDLE, slots: 120 } as const;

export function Clearing({
  id,
  look,
  sky = 'dusk',
  still,
  children,
}: {
  id: string;
  look?: ClearingLook;
  sky?: Sky;
  still: boolean;
  children: ReactNode;
}) {
  const map = useMemo(() => clearing(id, look), [id, look]);
  useFrame((_, dt) => {
    if (!still) stir.value += Math.min(dt, 0.1);
  });
  return (
    <>
      <Atmosphere sky={sky} still={still} from={SUN} />
      <SkyDome sky={sky} centre={CENTRE} sun={GLOW} />
      <Grade sky={sky} />
      <Ground map={map} low={LOW} />
      <group position={CENTRE}>{children}</group>
    </>
  );
}

/** A body as it is drawn in the game, for a scene to pose: the giant's stone alive, the Wayfarer in its own light. */
export async function sceneBody(
  asset: string,
  as: 'giant' | 'hero' | 'built',
): Promise<{ root: THREE.Object3D; clips: THREE.AnimationClip[]; dispose(): void }> {
  const { root, clips } = await actorModel(asset);
  const body = skinBySlot(root);
  for (const mesh of body.meshes) mesh.receiveShadow = as !== 'hero';
  for (const m of body.materials as THREE.MeshStandardNodeMaterial[])
    if (as === 'built') masonry(m, true, 1.7);
    else (as === 'giant' ? livingStone : heroLight)(m);
  return { root, clips, dispose: () => body.dispose() };
}
