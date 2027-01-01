// The title's painting, alive (docs/systems/site.md#the-title): the game's key art drawn on the canvas just where the page
// already shows it (ui/screens/Title.tsx puts the picture up at once; this lies over it when its programs are built), and
// what light and air do on it: the core, the eyes and the crystals breathe, the sun's shafts wander over the sky, dust runs
// low over the road, embers rise. One picture, two draws, so a phone keeps its battery. Everything moves in the shader,
// from one clock that starts at the still picture, so the change from the one to the other is not seen.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import {
  attribute,
  cos,
  float,
  fract,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { reducedMotion } from '../../settings/settings';
import { noiseMap } from '../effects/light';
import { SCENE } from '../palette';
import { CanvasBoundary, makeRenderer } from '../probe/canvas';
import { noteFrame } from '../probe/probe-store';
import { Staged } from '../probe/staged';
import { cover, type KeyArt, keyArtFor } from './layout';

const EMBERS = 46;

type Num = THREE.Node<'float'>;

const rgb = (hex: number, k = 1) => {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return vec3(c.r, c.g, c.b);
};

/** A plane over the whole window, whatever the camera. */
const overAll = vec4(positionGeometry.xy, 0, 1);

function paint(art: THREE.Texture) {
  const time = uniform(0);
  /** The part of the picture shown: its near corner and its size, in shares of the picture (layout.ts `cover`). */
  const part = uniform(new THREE.Vector4(0, 0, 1, 1));
  const wake = smoothstep(0, 4, time);

  // The picture's own place, from its top left.
  const at = part.xy.add(vec2(uv().x, float(1).sub(uv().y)).mul(part.zw));
  const sky = float(1)
    .sub(smoothstep(0.3, 0.62, at.y))
    .mul(wake);
  // The clouds turn over slowly.
  const turn = texture(noiseMap(), at.mul(vec2(1.3, 2.1)).add(vec2(time.mul(0.006), 0))).g.sub(0.5);
  const seen = texture(art, at.add(vec2(turn.mul(0.012), turn.mul(0.005)).mul(sky))).rgb.toVar();

  // What the giant's life lights: whatever is teal in the painting, breathing from the chest outward.
  const teal = smoothstep(0.03, 0.2, seen.g.sub(seen.r)).mul(smoothstep(0.08, 0.4, seen.g));
  const breath = sin(time.mul(1.25).sub(at.y.mul(5)))
    .mul(0.5)
    .add(0.5);
  const alive = seen.add(seen.mul(teal).mul(breath.mul(0.95)).mul(wake));

  // The sun through the clouds: broad shafts leaning across the sky.
  const warm = smoothstep(0.12, 0.5, seen.r);
  const slant = at.x.add(at.y.mul(0.55));
  const shaft = texture(noiseMap(), vec2(slant.mul(1.15).sub(time.mul(0.009)), time.mul(0.004))).g;
  const lit = alive.mul(float(1).add(smoothstep(0.35, 0.95, shaft).sub(0.3).mul(0.42).mul(sky).mul(warm)));

  // Dust low over the road, before the wind, thicker toward the horizon.
  const low = smoothstep(0.5, 0.66, at.y).mul(float(1).sub(smoothstep(0.78, 1, at.y).mul(0.55)));
  const drift = texture(
    noiseMap(),
    vec2(at.x.mul(0.8).sub(time.mul(0.02)), at.y.mul(1.1).add(time.mul(0.003))),
  ).b;
  const wisps = texture(noiseMap(), vec2(at.x.mul(1.7).sub(time.mul(0.034)), at.y.mul(1.9))).g;
  const dust = smoothstep(0.35, 1.3, drift.add(wisps.mul(0.45)))
    .mul(low)
    .mul(0.24)
    .mul(wake);

  const material = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
  material.name = 'title_art';
  material.toneMapped = false;
  material.vertexNode = overAll;
  material.colorNode = mix(lit, rgb(SCENE.sunDust), dust);
  return { material, time, part };
}

/** The embers: each rises, sways and fades by its own numbers, in the vertex stage. */
function spark(time: Num, aspect: Num) {
  const s = attribute('seed', 'vec4');
  const life = fract(s.y.add(time.mul(s.z.mul(0.05).add(0.025))));
  const sway = sin(time.mul(s.z.add(0.6)).add(s.w.mul(20))).mul(0.03);
  const x = s.x.mul(2.2).sub(1.1).add(life.mul(0.34)).add(sway);
  const y = life.mul(2.3).sub(1.15);
  const size = s.z.mul(0.0045).add(0.0035);
  const material = new THREE.MeshBasicNodeMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
  });
  material.name = 'title_embers';
  material.toneMapped = false;
  material.vertexNode = vec4(
    x.add(positionGeometry.x.mul(size).div(aspect)),
    y.add(positionGeometry.y.mul(size)),
    0,
    1,
  );
  const shown = varying(
    sin(life.mul(Math.PI))
      .pow(0.7)
      .mul(
        cos(time.mul(s.z.mul(5).add(3)).add(s.w.mul(40)))
          .mul(0.3)
          .add(0.7),
      ),
  );
  const soft = float(1).sub(uv().sub(0.5).length().mul(2)).clamp(0, 1);
  material.colorNode = rgb(SCENE.ember, 1.6).add(rgb(SCENE.amberSun).mul(soft.pow(4)));
  material.opacityNode = soft
    .pow(2.2)
    .mul(shown)
    .mul(smoothstep(0, 3, time));
  return material;
}

/** A number in [0, 1) for ember `i`: the same embers every time. */
const roll = (i: number, k: number) => {
  const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function Painting({ art, which, still }: { art: THREE.Texture; which: KeyArt; still: boolean }) {
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const made = useMemo(() => {
    const plane = new THREE.PlaneGeometry(2, 2);
    const sheet = paint(art);
    const aspect = uniform(1);
    const embers = new THREE.InstancedBufferGeometry();
    embers.index = plane.index;
    embers.setAttribute('position', plane.getAttribute('position'));
    embers.setAttribute('uv', plane.getAttribute('uv'));
    const seeds = Float32Array.from({ length: EMBERS * 4 }, (_, i) => roll(i >> 2, i & 3));
    embers.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    embers.instanceCount = EMBERS;
    return {
      plane,
      embers,
      sheet,
      aspect,
      sparks: spark(sheet.time as unknown as Num, aspect as unknown as Num),
    };
  }, [art]);
  useEffect(
    () => () => {
      made.plane.dispose();
      made.embers.dispose();
      made.sheet.material.dispose();
      made.sparks.dispose();
    },
    [made],
  );
  useEffect(() => {
    const c = cover(size.width, size.height, which);
    made.sheet.part.value.set(c.x, c.y, c.width, c.height);
    made.aspect.value = size.width / size.height;
    invalidate();
  }, [made, size, which, invalidate]);
  useFrame((_, dt) => {
    noteFrame();
    if (!still) made.sheet.time.value += Math.min(dt, 0.1);
  });
  return (
    <>
      <mesh geometry={made.plane} material={made.sheet.material} frustumCulled={false} renderOrder={0} />
      {still ? null : (
        <mesh geometry={made.embers} material={made.sparks} frustumCulled={false} renderOrder={1} />
      )}
    </>
  );
}

/** The picture for the window's shape, loaded once (the page has it already: the same file). */
function useArt(): { art: THREE.Texture; which: KeyArt } | null {
  const upright = useThree((s) => s.size.height >= s.size.width);
  const [art, setArt] = useState<{ art: THREE.Texture; which: KeyArt } | null>(null);
  useEffect(() => {
    let live = true;
    let made: THREE.Texture | null = null;
    const which = keyArtFor(upright);
    new THREE.TextureLoader()
      .loadAsync(which.src)
      .then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        t.flipY = false;
        made = t;
        if (live) setArt({ art: t, which });
        else t.dispose();
      })
      // Without it the page's own picture stays.
      .catch(() => undefined);
    return () => {
      live = false;
      setArt(null);
      made?.dispose();
    };
  }, [upright]);
  return art;
}

function Scene({ still, onReady }: { still: boolean; onReady: () => void }) {
  const art = useArt();
  if (!art) return null;
  return (
    <>
      <Painting art={art.art} which={art.which} still={still} />
      {/* No frame until the programs are built (probe/staged.tsx). */}
      <Staged onReady={onReady} />
    </>
  );
}

export default function TitleCanvas() {
  const still = useMemo(reducedMotion, []);
  const [ready, setReady] = useState(false);
  return (
    <CanvasBoundary>
      <Canvas
        className="ww-title-alive"
        data-ready={ready || undefined}
        dpr={[1, 2]}
        frameloop={!ready ? 'never' : still ? 'demand' : 'always'}
        gl={(props) => makeRenderer(props, { alpha: true })}
      >
        <Scene still={still} onReady={() => setReady(true)} />
      </Canvas>
    </CanvasBoundary>
  );
}
