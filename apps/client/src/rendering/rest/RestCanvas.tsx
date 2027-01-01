// The rest between maps (card M3.C1, ui/screens/Rest.tsx): the Last Pilgrim lying at rest on the ash, breathing slowly
// (its `rest` clip), the Wayfarer standing by it, in the next map's light and air, seen from the side and above. The
// kit's own models (rendering/map/models.ts). The sanctuary (card M4.C2, ui/screens/Sanctuary.tsx) shows the same scene
// wearing the attachments of the upgrades held (`wear`, each on its sockets, at once when one is bought), and asks
// where places on the body fall on screen (`anchors` → `onSpots`) to stand its zone hotspots there.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { COLOSSI, WAYFARERS } from '@ww/game-data';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { type Layout, useScreen } from '../../app/screen-class';
import { reducedMotion } from '../../game/GameCanvas';
import { actorModel } from '../map/models';
import type { Sky } from '../materials/sky';
import { CanvasBoundary, makeRenderer } from '../probe/canvas';
import { CENTRE, Clearing, SUNK, sceneBody } from '../scene/Clearing';

/** From the colossus's side, a little ahead of it, and above (docs/game/13-ui-ux.md#the-sanctuary). */
const DIRECTION = new THREE.Vector3(1, 0.24, 0.45).normalize();
const FOV = 30;
/** What the camera looks at and must hold, in m: the colossus (sunk in the ash, or on its feet) and the Wayfarer by it. */
const HOLDS = {
  rest: { target: new THREE.Vector3(0, 3.6, 1), width: 19, height: 12 },
  idle: { target: new THREE.Vector3(0, 5.6, 1), width: 16, height: 14.5 },
} as const;
/** At rest between maps; on its feet in the sanctuary, where what is built on its fists and legs must show. */
export type Stance = keyof typeof HOLDS;
/** Where the Wayfarer stands: beside the colossus's head, facing it. */
const WAYFARER_AT = { x: 3.2, z: 6.2, turn: -2.3 };

/** Where the scene stands: its centre's shift from the window's, and the share of the window it has. */
export type Framing = Record<Layout, { x: number; y: number; width: number; height: number }>;

const REST_FRAMING: Framing = {
  // The upright phone: the colossus in the upper part, the panel below.
  column: { x: 0, y: -0.27, width: 1.1, height: 0.4 },
  wide: { x: 0, y: -0.16, width: 0.8, height: 0.5 },
  // Docked and sideways: the panel at the start side, the colossus in the rest.
  docked: { x: 0.2, y: 0, width: 0.55, height: 0.8 },
  sideways: { x: 0.24, y: 0, width: 0.5, height: 0.9 },
};

const aim = new THREE.Vector3();

function Frame({ framing, stance }: { framing: Framing; stance: Stance }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const layout = useScreen((s) => s.layout);
  useLayoutEffect(() => {
    const f = framing[layout];
    const hold = HOLDS[stance];
    const aspect = size.width / size.height;
    const span = Math.max(hold.height / f.height, hold.width / (aspect * f.width));
    const distance = span / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.position.copy(DIRECTION).multiplyScalar(distance).add(hold.target).add(CENTRE);
    camera.lookAt(aim.addVectors(hold.target, CENTRE));
    camera.far = distance + 420;
    camera.setViewOffset(
      size.width,
      size.height,
      -f.x * size.width,
      -f.y * size.height,
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, layout, framing, stance, invalidate]);
  return null;
}

/** A kit model playing one clip on a loop (still: its first pose, drawn once). */
function Actor({
  asset,
  as,
  clip,
  still,
  at = { x: 0, z: 0, turn: 0 },
  onRoot,
}: {
  asset: string;
  as: 'giant' | 'hero';
  clip: string;
  still: boolean;
  at?: { x: number; z: number; turn: number };
  /** The model's root once it stands in the scene, null when it leaves. */
  onRoot?: (root: THREE.Object3D | null) => void;
}) {
  const holder = useRef<THREE.Group>(null);
  const mixer = useRef<THREE.AnimationMixer | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    let made: { root: THREE.Object3D; mixer: THREE.AnimationMixer; dispose(): void } | null = null;
    sceneBody(asset, as)
      .then((model) => {
        if (!live || !holder.current) return model.dispose();
        const m = new THREE.AnimationMixer(model.root);
        const c = model.clips.find((x) => x.name === clip);
        if (c) m.clipAction(c).play();
        m.update(0);
        holder.current.add(model.root);
        made = { root: model.root, mixer: m, dispose: model.dispose };
        mixer.current = m;
        onRoot?.(model.root);
        invalidate();
      })
      .catch(() => {
        // No model (the assets not built): the scene stands without it.
      });
    return () => {
      live = false;
      mixer.current = null;
      if (made) {
        made.mixer.stopAllAction();
        made.root.removeFromParent();
        made.dispose();
        onRoot?.(null);
      }
    };
  }, [asset, as, clip, invalidate, onRoot]);
  useFrame((_, dt) => {
    if (!still) mixer.current?.update(Math.min(dt, 0.1));
  });
  return (
    <group ref={holder} position={[at.x, as === 'giant' ? -SUNK : 0, at.z]} rotation={[0, at.turn, 0]} />
  );
}

/** An attachment to wear: its asset, on each of the sockets it names (an upgrade's `shows`). */
export interface Worn {
  readonly asset: string;
  readonly sockets: readonly string[];
}

/**
 * The attachments on the colossus's sockets, each a dressed copy riding its socket's node (turned to its direction:
 * the attachment's +Y along it, docs/systems/assets.md#sockets-and-attachments). `onWorn` names the assets standing
 * once they are all on (one without its model or its socket is left out).
 */
function Wear({
  root,
  wear,
  onWorn,
}: {
  root: THREE.Object3D;
  wear: readonly Worn[];
  onWorn?: (assets: string[]) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    const added: THREE.Object3D[] = [];
    const one = async (w: Worn): Promise<string | null> => {
      let on = 0;
      for (const socket of w.sockets) {
        const node = root.getObjectByName(socket);
        if (!node) continue;
        const model = await actorModel(w.asset);
        if (!live) return null;
        node.add(model.root);
        added.push(model.root);
        on++;
      }
      return on > 0 ? w.asset : null;
    };
    Promise.all(wear.map((w) => one(w).catch(() => null))).then((worn) => {
      if (!live) return;
      invalidate();
      onWorn?.(worn.filter((a): a is string => a !== null));
    });
    return () => {
      live = false;
      for (const part of added) part.removeFromParent();
      invalidate();
    };
  }, [root, wear, onWorn, invalidate]);
  return null;
}

/** Where a place falls in the canvas, in CSS pixels from its top left. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

const at = new THREE.Vector3();
const nearest = new THREE.Vector3();

/**
 * Where each anchor falls on screen, told when one moves by a pixel or more: of an anchor's nodes, the one nearest
 * the camera (the arm on the near side, not the one behind the body).
 */
function Spots({
  root,
  anchors,
  onSpots,
}: {
  root: THREE.Object3D;
  anchors: Readonly<Record<string, readonly string[]>>;
  onSpots: (spots: Record<string, Spot>) => void;
}) {
  // What was told last, and of what (a new body or new anchors tell afresh).
  const last = useRef<{ root: THREE.Object3D; anchors: object; spots: Record<string, Spot> } | null>(null);
  useFrame(({ camera, size }) => {
    const spots: Record<string, Spot> = {};
    const told = last.current?.root === root && last.current.anchors === anchors ? last.current.spots : null;
    let moved = told === null;
    for (const [key, names] of Object.entries(anchors)) {
      let best = Number.POSITIVE_INFINITY;
      for (const name of names) {
        const node = root.getObjectByName(name);
        if (!node) continue;
        node.updateWorldMatrix(true, false);
        node.getWorldPosition(at);
        const d = at.distanceToSquared(camera.position);
        if (d < best) {
          best = d;
          nearest.copy(at);
        }
      }
      if (best === Number.POSITIVE_INFINITY) continue;
      nearest.project(camera);
      const spot = { x: ((nearest.x + 1) / 2) * size.width, y: ((1 - nearest.y) / 2) * size.height };
      const was = told?.[key];
      if (!was || Math.abs(was.x - spot.x) >= 1 || Math.abs(was.y - spot.y) >= 1) moved = true;
      spots[key] = spot;
    }
    if (!moved) return;
    last.current = { root, anchors, spots };
    onSpots(spots);
  });
  return null;
}

export default function RestCanvas({
  sky,
  framing = REST_FRAMING,
  stance = 'rest',
  wear,
  onWorn,
  anchors,
  onSpots,
}: {
  sky?: Sky;
  /** Where the scene stands in each layout (the sanctuary's leaves its panel more room). */
  framing?: Framing;
  stance?: Stance;
  /** The attachments the colossus wears (the sanctuary's upgrades held). */
  wear?: readonly Worn[];
  onWorn?: (assets: string[]) => void;
  /** Places on the colossus by name, each the nodes it may stand on; `onSpots` hears where they fall on screen. */
  anchors?: Readonly<Record<string, readonly string[]>>;
  onSpots?: (spots: Record<string, Spot>) => void;
}) {
  const still = useMemo(reducedMotion, []);
  const [body, setBody] = useState<THREE.Object3D | null>(null);
  const colossus = COLOSSI[0]?.asset;
  const wayfarer = WAYFARERS[0]?.asset;
  return (
    <CanvasBoundary>
      <Canvas
        dpr={[1, 2]}
        // It breathes: frames are wanted. A still scene draws only when something changes.
        frameloop={still ? 'demand' : 'always'}
        shadows="percentage"
        camera={{ fov: FOV, near: 1, far: 240 }}
        gl={(props) => makeRenderer(props, { alpha: false })}
      >
        <Frame framing={framing} stance={stance} />
        <Clearing id="rest" sky={sky} still={still}>
          {colossus ? (
            <Actor asset={colossus} as="giant" clip={stance} still={still} onRoot={setBody} />
          ) : null}
          {wayfarer ? <Actor asset={wayfarer} as="hero" clip="idle" still={still} at={WAYFARER_AT} /> : null}
        </Clearing>
        {body && wear ? <Wear root={body} wear={wear} onWorn={onWorn} /> : null}
        {body && anchors && onSpots ? <Spots root={body} anchors={anchors} onSpots={onSpots} /> : null}
      </Canvas>
    </CanvasBoundary>
  );
}
