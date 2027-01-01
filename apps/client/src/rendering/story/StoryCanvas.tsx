// The story's scenes (card M4.C4, ui/screens/Story.tsx; docs/game/02-story.md#the-awakening-mvp): short scripted beats
// played with the kit's own models (rendering/map/models.ts) on the ash, in a map's light. The awakening: the Last
// Pilgrim lying like a hill, the Wayfarer coming up to its flank, the core lit by the Resonator, the colossus rising,
// then walking. The ending (the Black Gate's): the colossus walking up to the shut gate, stopping before it as the
// Resonator hums, the gate opening unasked, the colossus walking through. The memory (card M4.C5, The Keeper's Hands):
// three stills under the amber sky (the frame grades them sepia): the giant mid-stride, the keeper lifting a Resonator
// before it, the giant kneeling with the keeper's hand on its stone. Each beat sets every actor's clip, where it
// stands and where it walks to; reduced motion shows each beat's last pose.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { COLOSSI, MAPS, WAYFARERS } from '@ww/game-data';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { useScreen } from '../../app/screen-class';
import { reducedMotion } from '../../game/GameCanvas';
import type { Sky } from '../materials/sky';
import { SCENE } from '../palette';
import { CanvasBoundary, makeRenderer } from '../probe/canvas';
import { noteFrame } from '../probe/probe-store';
import { CENTRE, Clearing, SUNK, sceneBody } from '../scene/Clearing';
import type { ClearingLook } from '../scene/layout';
import type { StoryScene } from './beats';

/** A place on the ash, in m; `turn` about the up axis (the models face +Z). */
interface Place {
  readonly x: number;
  readonly z: number;
  readonly turn?: number;
  /** How far it is sunk in the ash, in m. */
  readonly sunk?: number;
}

/**
 * What an actor does through a beat: its clip (looped, once over `seconds`, or held at its first or last pose), from
 * `at` walking to `to`.
 */
interface Cue {
  readonly clip: string;
  readonly once?: boolean;
  /** The clip's length in this beat (a once clip), in s. */
  readonly seconds?: number;
  readonly hold?: 'first' | 'last';
  readonly at: Place;
  readonly to?: Place;
}

interface Shot {
  readonly sky: Sky;
  /** What stands about it (the clearing's own when not said). */
  readonly ground?: ClearingLook;
  /** The camera's direction from its target, the target, and what it must hold (m). */
  readonly direction: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly extent: { readonly width: number; readonly height: number };
  /** Each beat of beats.ts: the actors' cues, and how bright the colossus's core burns (0–1). */
  readonly beats: readonly {
    readonly colossus: Cue;
    readonly wayfarer: Cue;
    readonly gate?: Cue;
    readonly core: number;
  }[];
}

/** Facing from `a` to `b`. */
const towards = (a: Place, b: Place) => Math.atan2(b.x - a.x, b.z - a.z);

/** The resting giant lies in the ash it has gathered, not on it. */
const LYING: Place = { x: 0, z: 0, sunk: SUNK };
const RISEN: Place = { x: 0, z: 0 };
const FLANK: Place = { x: 6, z: 6, turn: towards({ x: 6, z: 6 }, { x: 0, z: 3 }) };
const APPROACH: Place = { x: 11, z: 11 };
const RISEN_WALK: Place = { x: 0, z: 5 };

const GATE: Place = { x: 0, z: 0 };
const HALT: Place = { x: 0, z: 17, turn: Math.PI };
const FAR: Place = { x: 0, z: 30, turn: Math.PI };
const THROUGH: Place = { x: 0, z: -4, turn: Math.PI };
const BESIDE = (z: number): Place => ({ x: 5.5, z, turn: Math.PI });

const KEEPER: Place = { x: 0.5, z: 8, turn: Math.PI };
const KNELT: Place = { ...FLANK, x: 5, z: 5 };

/** The scenes, beat by beat (their lengths and lines: beats.ts). */
const SHOTS: Record<StoryScene, Shot> = {
  awakening: {
    sky: 'dusk',
    direction: [1, 0.11, 0.62],
    target: [0, 4.5, 3],
    extent: { width: 24, height: 18 },
    beats: [
      {
        colossus: { clip: 'rest', at: LYING },
        wayfarer: { clip: 'run', at: APPROACH, to: FLANK },
        core: 0,
      },
      {
        colossus: { clip: 'rest', at: LYING },
        wayfarer: { clip: 'interact', at: FLANK },
        core: 0.6,
      },
      {
        colossus: { clip: 'rise', once: true, seconds: 3.5, at: LYING, to: RISEN },
        wayfarer: { clip: 'idle', at: { ...FLANK, x: 8 } },
        core: 1,
      },
      {
        colossus: { clip: 'walk', at: RISEN, to: RISEN_WALK },
        wayfarer: { clip: 'run', at: { ...FLANK, x: 8 }, to: { x: 8, z: 10 } },
        core: 0.7,
      },
    ],
  },
  ending: {
    sky: 'gate',
    // The Gate brings its own walls.
    ground: { strewn: false, rock: 30 },
    direction: [0.7, 0.15, 1],
    target: [0, 6, 8],
    extent: { width: 26, height: 22 },
    beats: [
      {
        colossus: { clip: 'walk', at: FAR, to: HALT },
        wayfarer: { clip: 'run', at: BESIDE(28), to: BESIDE(15) },
        gate: { clip: 'open', hold: 'first', at: GATE },
        core: 0.3,
      },
      {
        colossus: { clip: 'idle', at: HALT },
        wayfarer: { clip: 'interact', at: { ...BESIDE(15), turn: towards(BESIDE(15), GATE) } },
        gate: { clip: 'open', hold: 'first', at: GATE },
        core: 1,
      },
      {
        colossus: { clip: 'idle', at: HALT },
        wayfarer: { clip: 'idle', at: { ...BESIDE(15), turn: towards(BESIDE(15), GATE) } },
        gate: { clip: 'open', once: true, seconds: 3.5, at: GATE },
        core: 1,
      },
      {
        colossus: { clip: 'walk', at: HALT, to: THROUGH },
        wayfarer: { clip: 'run', at: BESIDE(15), to: BESIDE(-2) },
        gate: { clip: 'open', hold: 'last', at: GATE },
        core: 0.7,
      },
    ],
  },
  // Stills: every pose held (the walk at its first, the rest as it lies), the keeper's Resonator raised.
  memory: {
    sky: 'amber',
    direction: [1, 0.1, 0.7],
    target: [0, 5, 3],
    extent: { width: 24, height: 18 },
    beats: [
      {
        colossus: { clip: 'walk', hold: 'first', at: { x: 0, z: 0 } },
        wayfarer: { clip: 'idle', hold: 'first', at: { x: 7, z: 14, turn: Math.PI } },
        core: 0.4,
      },
      {
        colossus: { clip: 'idle', hold: 'first', at: { x: 0, z: 0 } },
        wayfarer: { clip: 'interact', hold: 'last', at: KEEPER },
        core: 0.7,
      },
      {
        colossus: { clip: 'rest', hold: 'first', at: LYING },
        wayfarer: { clip: 'interact', hold: 'last', at: KNELT },
        core: 0.8,
      },
      {
        colossus: { clip: 'rest', hold: 'first', at: LYING },
        wayfarer: { clip: 'interact', hold: 'last', at: KNELT },
        core: 1,
      },
    ],
  },
};

/** Where the scene stands: its centre a little above the window's, clear of the caption below. */
const FRAMING = {
  column: { y: -0.04, width: 1.05, height: 0.66 },
  wide: { y: -0.05, width: 0.8, height: 0.72 },
  docked: { y: -0.05, width: 0.8, height: 0.72 },
  sideways: { y: -0.04, width: 0.8, height: 0.74 },
} as const;
const FOV = 30;

function Frame({ shot }: { shot: Shot }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const layout = useScreen((s) => s.layout);
  useLayoutEffect(() => {
    const f = FRAMING[layout];
    const aspect = size.width / size.height;
    const span = Math.max(shot.extent.height / f.height, shot.extent.width / (aspect * f.width));
    const distance = span / 2 / Math.tan((FOV * Math.PI) / 360);
    const target = new THREE.Vector3(...shot.target).add(CENTRE);
    camera.position
      .set(...shot.direction)
      .normalize()
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    camera.far = distance + 420;
    camera.setViewOffset(size.width, size.height, 0, -f.y * size.height, size.width, size.height);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, layout, shot, invalidate]);
  return null;
}

/** A kit model doing its cue: the clip, and the walk from `at` to `to` over the beat. */
function Actor({
  asset,
  as = 'built',
  cue,
  beatSeconds,
  still,
  onRoot,
}: {
  asset: string;
  as?: 'giant' | 'hero' | 'built';
  cue: Cue;
  beatSeconds: number;
  still: boolean;
  onRoot?: (root: THREE.Object3D | null) => void;
}) {
  const holder = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const [model, setModel] = useState<{ root: THREE.Object3D; clips: THREE.AnimationClip[] } | null>(null);
  const mixer = useMemo(() => (model ? new THREE.AnimationMixer(model.root) : null), [model]);
  /** Seconds into the cue. */
  const clock = useRef(0);

  useEffect(() => {
    let live = true;
    let body: Awaited<ReturnType<typeof sceneBody>> | null = null;
    sceneBody(asset, as)
      .then((m) => {
        if (!live || !holder.current) return m.dispose();
        body = m;
        holder.current.add(m.root);
        setModel(m);
        onRoot?.(m.root);
      })
      .catch(() => {
        // No model (the assets not built): the scene plays without it.
      });
    return () => {
      live = false;
      if (body) {
        body.root.removeFromParent();
        body.dispose();
        onRoot?.(null);
      }
    };
  }, [asset, as, onRoot]);

  useEffect(() => {
    if (!mixer || !model) return;
    clock.current = still ? beatSeconds : 0;
    mixer.stopAllAction();
    const c = model.clips.find((x) => x.name === cue.clip);
    if (c) {
      const action = mixer.clipAction(c);
      if (cue.once) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      action.setDuration(cue.once && cue.seconds ? cue.seconds : c.duration);
      action.reset().play();
      if (cue.hold) {
        action.paused = true;
        action.time = cue.hold === 'last' ? c.duration * 0.9999 : 0;
      }
      // Reduced motion: the beat's last pose (a once clip's end), drawn once.
      mixer.update(still && cue.once && !cue.hold ? (cue.seconds ?? c.duration) : 0);
    }
    place(holder.current, cue, still ? 1 : 0);
    invalidate();
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, model, cue, still, beatSeconds, invalidate]);

  useFrame((_, dt) => {
    if (still || !mixer) return;
    const step = Math.min(dt, 0.1);
    clock.current += step;
    mixer.update(step);
    place(holder.current, cue, Math.min(1, clock.current / beatSeconds));
  });
  return <group ref={holder} />;
}

/** Stands an actor along its cue's walk, `p` of the way, facing where it goes (standing: its place's own turn). */
function place(g: THREE.Group | null, cue: Cue, p: number): void {
  if (!g) return;
  const to = cue.to ?? cue.at;
  const sunk = (cue.at.sunk ?? 0) + ((to.sunk ?? 0) - (cue.at.sunk ?? 0)) * p;
  g.position.set(cue.at.x + (to.x - cue.at.x) * p, -sunk, cue.at.z + (to.z - cue.at.z) * p);
  const moving = to.x !== cue.at.x || to.z !== cue.at.z;
  g.rotation.y = moving ? towards(cue.at, to) : (cue.at.turn ?? 0);
}

/** Each frame drawn, for the renderer's probe (the dev handle's `renderer()`). */
function Frames() {
  useFrame(noteFrame);
  return null;
}

/** The core's light at its fullest. */
const BRIGHT = 9;

/** The core's light: a teal glow on the colossus's `core` node, as bright as the beat asks, eased. */
function Core({ root, level, still }: { root: THREE.Object3D; level: number; still: boolean }) {
  const light = useMemo(() => new THREE.PointLight(SCENE.core, 0, 11, 1.6), []);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const node = root.getObjectByName('core') ?? root;
    // Before the chest, not in it: it casts no shadow, and from within it lit the far sides of the limbs through the stone.
    light.position.set(0, -1.6, 2.4);
    node.add(light);
    return () => {
      light.removeFromParent();
    };
  }, [root, light]);
  useEffect(() => {
    if (still) {
      light.intensity = level * BRIGHT;
      invalidate();
    }
  }, [still, level, light, invalidate]);
  useFrame((_, dt) => {
    if (still) return;
    light.intensity += (level * BRIGHT - light.intensity) * Math.min(1, dt * 2);
  });
  return null;
}

export default function StoryCanvas({
  scene,
  beat,
  seconds,
}: {
  scene: StoryScene;
  beat: number;
  seconds: number;
}) {
  const still = useMemo(reducedMotion, []);
  const shot = SHOTS[scene];
  const at = Math.min(beat, shot.beats.length - 1);
  const b = shot.beats[at];
  const [body, setBody] = useState<THREE.Object3D | null>(null);
  const colossus = COLOSSI[0]?.asset;
  const wayfarer = WAYFARERS[0]?.asset;
  // The structure at the region's gate (the Black Gate): the map that has one.
  const gate = MAPS.find((m) => m.gate)?.gate;
  if (!b) return null;
  return (
    <CanvasBoundary>
      <Canvas
        dpr={[1, 2]}
        frameloop={still ? 'demand' : 'always'}
        shadows="percentage"
        camera={{ fov: FOV, near: 1, far: 260 }}
        gl={(props) => makeRenderer(props, { alpha: false })}
      >
        <Frame shot={shot} />
        <Frames />
        <Clearing id={scene} look={shot.ground} sky={shot.sky} still={still}>
          {colossus ? (
            <Actor
              asset={colossus}
              as="giant"
              cue={b.colossus}
              beatSeconds={seconds}
              still={still}
              onRoot={setBody}
            />
          ) : null}
          {wayfarer ? (
            <Actor asset={wayfarer} as="hero" cue={b.wayfarer} beatSeconds={seconds} still={still} />
          ) : null}
          {b.gate && gate ? <Actor asset={gate} cue={b.gate} beatSeconds={seconds} still={still} /> : null}
          {body ? <Core root={body} level={b.core} still={still} /> : null}
        </Clearing>
      </Canvas>
    </CanvasBoundary>
  );
}
