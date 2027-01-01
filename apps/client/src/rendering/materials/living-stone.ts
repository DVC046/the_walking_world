// The giant's body (docs/systems/terrain.md#the-giant, docs/game/11-art-direction.md): over its drafted paint, what
// makes it stone that has stood a long time and is alive: grey where the draft is cream, moss and dry grass on
// whatever looks up, grime gathered low, and in the joints between its stones the core's light, seeping where the
// life runs (its chest, its arms) and slowly breathing. Worked out at the body at rest, so it stays put as it walks.
import {
  cross,
  dFdx,
  dFdy,
  float,
  luminance,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { noiseMap, stir } from '../effects/light';
import { SCENE } from '../palette';

type Num = THREE.Node<'float'>;
type Colour = THREE.Node<'vec3'>;

const rgb = (hex: number) => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};

/** How much life runs in the joints: 1 at rest, more while the core flares or a blow gathers. */
export const veins = uniform(1);

/** Ages and wakes the stone of a body's material (its colour and its light are read from what it has). */
export function livingStone(material: THREE.MeshStandardNodeMaterial): void {
  const paint = material.colorNode as Colour | null;
  if (!paint) return;
  const glow = material.emissiveNode as Colour | null;
  const at = positionGeometry;
  const broad = texture(noiseMap(), vec2(at.x.add(at.y.mul(0.35)), at.z.sub(at.y.mul(0.8))).div(7.3)).r;
  const speck = texture(noiseMap(), vec2(at.x.add(at.y), at.z.add(at.y.mul(0.7))).div(0.55)).g;
  const fine = texture(noiseMap(), vec2(at.x.sub(at.z.mul(0.4)), at.y.add(at.z.mul(0.5))).div(1.9)).r;

  // Stone is what has little colour of its own: crystal, gold and roots keep theirs.
  const top = paint.r.max(paint.g).max(paint.b);
  const low = paint.r.min(paint.g).min(paint.b);
  const hue = top.sub(low).div(top.max(0.02));
  const teal = smoothstep(0.02, 0.12, paint.g.sub(paint.r)) as unknown as Num;
  // The temple on its back is the same old stone, though the draft paints it tan.
  const temple = smoothstep(8.2, 8.8, at.y).mul(float(1).sub(teal));
  const stone = float(1)
    .sub(smoothstep(0.42, 0.62, hue))
    .max(temple) as unknown as Num;
  const l = luminance(paint);
  // The draft's bare white patches, held to the brightness of stone.
  const held = paint.mul(l.min(0.2).div(l.max(0.02)));

  const grey = mix(vec3(l.min(0.2)), held, 0.5)
    .mul(rgb(0xe3dfe0))
    .mul(mix(float(0.52), float(0.86), broad));
  const aged = mix(paint, grey, stone.mul(float(1).sub(teal)));

  // Moss on what looks up, deepest in the hollows.
  const up = normalWorld.y;
  const bed = smoothstep(
    0.5,
    1.15,
    up.add(broad.sub(0.5).mul(0.75)).add(fine.sub(0.5).mul(0.4)).add(speck.sub(0.5).mul(0.35)),
  );
  const high = smoothstep(3.5, 7.5, at.y);
  const green = mix(rgb(SCENE.moss), rgb(SCENE.mossDry), smoothstep(0.3, 0.8, broad));
  // Dusted with the ash that falls on it, its tufts dark between.
  const moss = mix(green, vec3(luminance(green)).mul(rgb(0xfff2dc)), 0.24).mul(
    mix(float(0.35), float(1.25), speck.mul(0.6).add(fine.mul(0.4))),
  );
  const mossy = bed
    .mul(mix(float(0.25), float(0.8), high))
    .mul(stone)
    .mul(float(1).sub(temple.mul(0.45)))
    .mul(float(1).sub(teal));
  const grown = mix(aged, moss, mossy);

  // Grime low on the legs, where the ash is thrown.
  const grime = float(1).sub(smoothstep(0, 2.6, at.y.add(broad.mul(0.8))));
  material.colorNode = mix(grown, rgb(SCENE.ash).mul(0.9), grime.mul(0.5)) as unknown as Colour;

  // The joints: the draft paints them dark. The life runs in some of them, strongest about the chest and the arms.
  const joint = float(1)
    .sub(smoothstep(0.018, 0.06, l))
    .mul(stone);
  const runs = smoothstep(
    0.5,
    0.72,
    broad.add(smoothstep(-1, 3, at.z).mul(0.14)).add(fine.sub(0.5).mul(0.2)),
  );
  const breath = sin(stir.mul(1.1).add(at.y.mul(0.35)).add(at.z.mul(0.25)))
    .mul(0.3)
    .add(0.8);
  const life = rgb(SCENE.core).mul(joint).mul(runs).mul(breath).mul(veins).mul(float(1).sub(mossy)).mul(1.5);
  // Where a great bend draws the skin out into a sheet (the folded arms at rest), there is no light in it, only root.
  const size = (p: THREE.Node<'vec3'>) => cross(dFdx(p), dFdy(p)).length();
  const drawn = smoothstep(1.7, 3.4, size(positionWorld).div(size(at).max(1e-9)));
  material.colorNode = mix(
    material.colorNode as Colour,
    rgb(SCENE.root).mul(mix(float(0.25), float(0.7), fine)),
    drawn,
  ) as unknown as Colour;
  // The draft's stray white faces among the crystals are stone, not light.
  material.emissiveNode = (glow ? glow.mul(teal).add(life) : life).mul(
    float(1).sub(drawn),
  ) as unknown as Colour;
}
