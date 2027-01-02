// The sky a low camera sees (docs/systems/terrain.md#the-clearing): on a dome about the scene, a dusk banked with
// cloud and lit from under where the sun stands, over ranges of hills each paler than the one before it. In a map the
// camera looks down and never sees it.
import { useLayoutEffect, useMemo } from 'react';
import {
  atan,
  cameraPosition,
  dFdx,
  dFdy,
  float,
  fract,
  mix,
  normalize,
  positionWorld,
  sin,
  smoothstep,
  texture,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { noiseMap, stir } from '../effects/light';
import { SKIES, type Sky } from '../materials/sky';
import { SCENE } from '../palette';

type Num = THREE.Node<'float'>;

const RADIUS = 210;

const rgb = (hex: number) => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};

function domeMaterial(sky: Sky, sun: THREE.Vector3): THREE.MeshBasicNodeMaterial {
  const look = SKIES[sky];
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  m.name = 'sky_dome';
  // As seen from where the camera stands: the sky is as far for every place.
  const d = normalize(positionWorld.sub(cameraPosition));
  // Turns about the scene, and every pattern a whole number of times round, or its ends would not meet. Where the turn
  // starts again its slope leaps, and the texture with it: the gentler of two slopes half a turn apart is taken.
  const around = atan(d.x, d.z);
  const lap = around.div(Math.PI * 2);
  const other = fract(lap.add(1));
  const slope = (d: typeof dFdx) => {
    const [a, b] = [d(lap), d(other)];
    return a.abs().lessThan(b.abs()).select(a, b);
  };
  const [lapX, lapY] = [slope(dFdx).toVar(), slope(dFdy).toVar()];
  const noise = (times: number, drift: Num, v: Num) =>
    texture(noiseMap(), vec2(lap.mul(times).add(drift), v)).grad(
      vec2(lapX.mul(times), dFdx(v)),
      vec2(lapY.mul(times), dFdy(v)),
    );
  const up = d.y;
  const haze = rgb(look.haze);
  const glow = rgb(look.sun);

  // How near the sun's side, and how low: the light lies along the horizon.
  const side = d.xz.normalize().dot(vec2(sun.x, sun.z).normalize()).mul(0.5).add(0.5);
  const near = side.pow(5);
  const low = float(1).sub(smoothstep(-0.02, 0.26, up));
  // Cloud in long banks, drawn out the nearer they lie to the horizon.
  const reach = float(1).div(up.max(0).add(0.07));
  const drift = stir.mul(0.0011);
  const broad = noise(6, drift as unknown as Num, reach.mul(0.24) as unknown as Num).r;
  const torn = noise(
    19,
    drift.mul(3.2).add(0.37) as unknown as Num,
    reach.mul(0.93).add(0.37) as unknown as Num,
  ).g;
  const bank = smoothstep(0.34, 0.66, broad.mul(0.72).add(torn.mul(0.34)));
  const open = mix(haze.mul(0.95), glow.mul(mix(float(0.5), float(1.7), near)), low.mul(0.9));
  const under = mix(rgb(SCENE.cloudShade), glow.mul(0.8), near.mul(low).mul(0.75));
  const sky3 = mix(mix(open, haze.mul(0.42), smoothstep(0.1, 0.75, up)), under, bank.mul(0.9));

  // Three ranges, the farthest the palest.
  let c = sky3 as unknown as THREE.Node<'vec3'>;
  const ranges: [number, number, number, number][] = [
    [0.03, 0.03, 3, 0.16],
    [0.014, 0.026, 5, 0.34],
    [0.002, 0.018, 10, 0.55],
  ];
  ranges.forEach(([base, rise, beat, dark], i) => {
    const n = noise(
      Math.round(beat * 0.57),
      float(i * 0.31) as unknown as Num,
      float(i * 0.27 + 0.13) as unknown as Num,
    ).r;
    const jag = noise(
      Math.round(beat * 2.6),
      float(0) as unknown as Num,
      float(i * 0.41 + 0.2) as unknown as Num,
    ).g;
    const line = float(base)
      .add(n.sub(0.35).mul(rise * 2.2))
      .add(jag.sub(0.5).mul(rise * 0.32))
      .add(sin(around.mul(beat)).mul(rise * 0.25));
    const hill = mix(haze.mul(1.08), rgb(SCENE.stoneDark).mul(0.7), dark).add(
      glow.mul(near.mul(0.16 * (1 - dark))),
    );
    c = mix(
      c,
      hill,
      float(1).sub(smoothstep(-0.0015, 0.0015, up.sub(line))),
    ) as unknown as THREE.Node<'vec3'>;
  });
  // The ground's own haze meets it with no seam.
  m.colorNode = mix(
    c,
    haze,
    float(1)
      .sub(smoothstep(-0.03, 0.022, up))
      .mul(0.85),
  );
  return m;
}

/** `sun`: where the light lies along the horizon. */
export function SkyDome({ sky, centre, sun }: { sky: Sky; centre: THREE.Vector3; sun: THREE.Vector3 }) {
  const made = useMemo(() => {
    const material = domeMaterial(sky, sun);
    return { material, geometry: new THREE.SphereGeometry(RADIUS, 48, 24) };
  }, [sky, sun]);
  useLayoutEffect(
    () => () => {
      made.material.dispose();
      made.geometry.dispose();
    },
    [made],
  );
  return (
    <mesh
      name="sky_dome"
      geometry={made.geometry}
      material={made.material}
      position={centre}
      frustumCulled={false}
      renderOrder={-1}
    />
  );
}
