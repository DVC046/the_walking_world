// The picture's last hand (docs/systems/terrain.md#the-picture): the scene drawn to a texture in full light, its glows
// spilled over their edges (bloom), then graded: shade leaning to the sky's cool, light to the sun's warm, the corners
// drawn in. The frame governor sheds the bloom when frames run long; the scene is drawn the same way either way, so no
// pipeline is built when it goes.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { float, luminance, mix, pass, screenUV, smoothstep, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SKIES, type Sky } from '../materials/sky';
import { bloomOn } from '../perf/stats';

/** Bloom: how much spills, how far, and from what brightness (the lit ground stays under it). */
const BLOOM = { strength: 0.42, radius: 0.55, threshold: 0.95 } as const;

type Colour = THREE.Node<'vec3'>;

function make(gl: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera, sky: Sky) {
  const { grade } = SKIES[sky];
  const shade = new THREE.Color(grade.shade);
  const light = new THREE.Color(grade.light);
  const drawn = pass(scene, camera);
  const seen = drawn.getTextureNode('output');
  const spill = bloom(seen, BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  // A quarter of the picture's side: soft light needs no more, and a phone pays a quarter of the half's fill.
  spill.setResolutionScale(0.25);
  const finish = (c: Colour) => {
    const l = luminance(c);
    const tone = mix(
      vec3(shade.r, shade.g, shade.b),
      vec3(light.r, light.g, light.b),
      smoothstep(0.02, 0.55, l),
    );
    const rich = mix(vec3(l), c, float(grade.saturation)).max(0);
    const d = screenUV.sub(0.5).length();
    const corners = float(1).sub(smoothstep(0.38, 0.86, d).mul(grade.corners));
    return vec4(rich.mul(tone).mul(grade.exposure).mul(corners), 1);
  };
  const withBloom = new THREE.RenderPipeline(gl, finish(seen.rgb.add(spill.rgb) as unknown as Colour));
  const without = new THREE.RenderPipeline(gl, finish(seen.rgb as unknown as Colour));
  return {
    withBloom,
    without,
    dispose() {
      withBloom.dispose();
      without.dispose();
      spill.dispose();
      drawn.dispose();
    },
  };
}

export function Grade({ sky }: { sky: Sky }) {
  const gl = useThree((s) => s.gl) as unknown as THREE.WebGPURenderer;
  const scene = useThree((s) => s.scene) as unknown as THREE.Scene;
  const camera = useThree((s) => s.camera) as unknown as THREE.Camera;
  const made = useMemo(() => {
    // Keeps the palette's own colours up to the highlights: a warning is the ember the interface shows.
    gl.toneMapping = THREE.NeutralToneMapping;
    return make(gl, scene, camera, sky);
  }, [gl, scene, camera, sky]);
  useEffect(() => () => made.dispose(), [made]);
  // A priority above 0 takes the drawing over from R3F.
  useFrame(() => {
    (bloomOn() ? made.withBloom : made.without).render();
  }, 1);
  return null;
}
