// The map's sites on the game canvas (card M2.C3, docs/systems/sites-screen.md): each site's model turned with its front
// to the route (the camera looks from the south-west: at yaw 0 a site would show its back), waking as the Wayfarer
// comes near (`wake` or `open`, played once) and spent once found (`spent`); a tall gold column of light over its
// `glow` or `fire` node, seen from far and sinking out once found; the reach's ring on the ground as the Wayfarer comes;
// on a find a gold burst there (a flash, a ring running out, the column flaring). Reads the session (look.ts); never
// writes the world. The batches are made once; the models load once each.
import { useFrame } from '@react-three/fiber';
import { INTERACT_RADIUS, type SiteState } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { drawn } from '../../rendering/effects/feed';
import { actorModel } from '../../rendering/map/models';
import { SCENE } from '../../rendering/palette';
import type { Session } from '../session';
import { disposePieces, makePiece, type Piece, put, ringOf, show } from '../skills/pieces';
import { burstPhase, columnGlow, reachGlow, routeFacing, SPENT_CLIP, siteMood, WAKE_CLIPS } from './look';

/** The column of light: its height (m), its outer and inner radii, their brightness. */
const COLUMN_H = 34;
const COLUMN_R = 0.7;
const CORE_R = 0.22;
const COLUMN_K = 0.24;
const CORE_K = 0.45;
/** The nodes a column stands on, in the order looked for (the assets' contract: docs/game/compendium/ashen-marches.md). */
const LIGHT_NODES = ['glow', 'fire'] as const;
/** Without its model yet: the column's foot over the site (m). */
const FOOT = 1.5;
/** The burst: the flash's radius at its height, the ring's reach (m). */
const FLASH_R = 1.8;
const RING_TO = 7.5;
const RING_Y = 0.06;
const REACH_Y = 0.035;
/** A find's step when the screen did not see it: its column long sunk, no burst. */
const LONG_AGO = -1e9;

const gold = new THREE.Color(SCENE.gold);
const white = new THREE.Color(0xfff4d6);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const foot = new THREE.Vector3();

function at(x: number, y: number, z: number, sx: number, sy: number, sz: number): THREE.Matrix4 {
  return m.compose(p.set(x, y, z), q.identity(), s.set(sx, sy, sz));
}

/** One site's model as loaded: its holder, its clips, the node its column stands on. */
interface Shown {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly wake?: THREE.AnimationAction;
  readonly spent?: THREE.AnimationAction;
  readonly light: THREE.Object3D | null;
  mood: 'rest' | 'wake' | 'spent';
}

function once(
  mixer: THREE.AnimationMixer,
  clip: THREE.AnimationClip | undefined,
): THREE.AnimationAction | undefined {
  if (!clip) return undefined;
  const a = mixer.clipAction(clip);
  a.setLoop(THREE.LoopOnce, 1);
  a.clampWhenFinished = true;
  return a;
}

export function SiteActors({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const list: readonly SiteState[] = session.world.sites.list;
  const shown = useRef<(Shown | null)[]>([]);
  const made = useMemo(() => {
    const n = Math.max(1, list.length);
    const column = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0);
    const pieces = {
      column: makePiece('sites/column', column, 2 * n, { glow: true, look: 'column', order: 4 }),
      reach: makePiece('sites/reach', ringOf(0.84), n, { glow: true, look: 'band', order: 2 }),
      ring: makePiece('sites/burst-ring', ringOf(0.6), n, { glow: true, look: 'band' }),
      flash: makePiece('sites/burst-flash', new THREE.IcosahedronGeometry(1, 2), n, {
        glow: true,
        look: 'orb',
      }),
    } satisfies Record<string, Piece>;
    return { pieces, foundAt: new Float64Array(n).fill(-1) };
  }, [list]);

  useEffect(() => {
    const g = group.current;
    const pieces = Object.values(made.pieces);
    for (const piece of pieces) g?.add(piece.mesh);
    return () => disposePieces(pieces);
  }, [made]);

  // The models: one per site, turned to the route.
  useEffect(() => {
    let live = true;
    const route = session.world.map.route;
    shown.current = list.map(() => null);
    list.forEach((site, k) => {
      actorModel(site.def.asset)
        .then(({ root, clips }) => {
          if (!live || !group.current) return;
          root.position.set(site.site.at.x, 0, site.site.at.z);
          root.rotation.y = routeFacing(site.site.at, route);
          group.current.add(root);
          const mixer = new THREE.AnimationMixer(root);
          const clip = (name: string) => clips.find((c) => c.name === name);
          const light = LIGHT_NODES.map((name) => root.getObjectByName(name)).find(Boolean) ?? null;
          shown.current[k] = {
            root,
            mixer,
            wake: once(mixer, WAKE_CLIPS.map(clip).find(Boolean)),
            spent: once(mixer, clip(SPENT_CLIP)),
            light,
            mood: 'rest',
          };
        })
        .catch((e) => console.error(`the site ${site.def.asset} could not be loaded`, e));
    });
    return () => {
      live = false;
      for (const one of shown.current) {
        if (!one) continue;
        one.mixer.stopAllAction();
        one.mixer.uncacheRoot(one.root);
        one.root.removeFromParent();
      }
      shown.current = [];
    };
  }, [session, list]);

  useFrame((_, dt) => {
    const { now } = session;
    const { column, reach, ring, flash } = made.pieces;
    for (const e of session.events) {
      if (e.type !== 'site_found') continue;
      const k = list.findIndex((site) => site.site.index === e.subject);
      if (k >= 0) made.foundAt[k] = e.step;
    }
    const w = session.view().wayfarer;
    const step = session.paused ? 0 : Math.min(dt, 0.1);
    let columns = 0;
    let bursts = 0;
    let loaded = 0;
    for (let k = 0; k < list.length; k++) {
      const site = list[k] as SiteState;
      const one = shown.current[k];
      const { x, z } = site.site.at;
      // A site found before this screen saw it has no burst, only its column gone (found long ago).
      const seen = made.foundAt[k] ?? -1;
      const foundAt = site.found ? (seen >= 0 ? seen : LONG_AGO) : null;

      if (one) {
        loaded++;
        const mood = siteMood(site, w.x, w.z);
        if (mood !== one.mood) {
          if (mood === 'wake' && one.mood === 'rest') one.wake?.reset().play();
          if (mood === 'spent') {
            if (one.mood === 'rest') one.wake?.reset().play();
            if (one.spent) {
              one.wake?.stop();
              one.spent.reset().play();
            }
          }
          one.mood = mood;
        }
        one.mixer.update(step);
      }

      // The column over its light, sinking out once found; flaring through the burst.
      if (one?.light) one.light.getWorldPosition(foot);
      else foot.set(x, FOOT, z);
      const glow = columnGlow(now, foundAt);
      const burst = burstPhase(now, foundAt);
      const flare = burst >= 0 ? 1 + 1.5 * (1 - burst) : 1;
      if (glow > 0) {
        const h = COLUMN_H * (0.4 + 0.6 * glow);
        put(column, at(foot.x, foot.y, foot.z, COLUMN_R, h, COLUMN_R), gold, COLUMN_K * glow * flare);
        put(column, at(foot.x, foot.y, foot.z, CORE_R, h, CORE_R), white, CORE_K * glow * flare);
        columns++;
      }

      // The reach on the ground.
      const r = reachGlow(site, w.x, w.z);
      if (r > 0) put(reach, at(x, REACH_Y, z, INTERACT_RADIUS, 1, INTERACT_RADIUS), gold, 0.25 + 0.5 * r);

      // The gold burst on the find: a flash at the light and a ring running out over the ground.
      if (burst >= 0) {
        bursts++;
        const fade = 1 - burst;
        const fr = FLASH_R * (0.4 + 0.6 * Math.sqrt(burst));
        put(flash, at(foot.x, foot.y, foot.z, fr, fr, fr), white, fade * fade);
        const rr = 0.8 + (RING_TO - 0.8) * Math.sqrt(burst);
        put(ring, at(x, RING_Y, z, rr, 1, rr), gold, fade);
      }
    }
    show(column);
    show(reach);
    show(ring);
    show(flash);
    drawn.columns = columns;
    drawn.burst = bursts;
    drawn.sites = loaded;
  });

  return <group ref={group} name="sites" />;
}
