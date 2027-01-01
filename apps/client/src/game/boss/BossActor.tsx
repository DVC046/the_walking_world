// The boss on the game canvas (card M3.C2, docs/systems/boss-screen.md): each boss kind of the map's Hollow as its
// own model (the crowd leaves bosses to it), one body each, posed by its state (look.ts `bossPose`): its walk, the
// maul's and the ring's wind and strike stretched over their warnings, a flinch now and then, the roar between phases,
// the stagger while stunned, and the burrow: it sinks into the ash over the warning, moves under it and erupts where it
// strikes. Its weak points (the model's `weak…` nodes, each with a light of its own) glow dull while shut, pulse
// bright while open and flash then go dark when one breaks. Fallen, it crumbles where it fell and sinks. Reads the
// session; never writes the world. The models load once, drawn one mesh a material slot (merge.ts) but for the weak
// points; nothing is allocated per frame.
import { useFrame } from '@react-three/fiber';
import { type World, weakPointsOf } from '@ww/game-core';
import type { MaterialSlot } from '@ww/shared/rules/assets';
import type { Enemy } from '@ww/shared/schemas';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { actorModel } from '../../rendering/map/models';
import { hide, mapOf, slotMaterial } from '../../rendering/materials/library';
import { isGlow } from '../../rendering/materials/looks';
import { IDLE_RATE, STRIDE_RADII } from '../hollow/pose';
import { type SkinnedBody, skinBySlot } from '../merge';
import type { Session } from '../session';
import { STEP } from '../session';
import {
  type BossClips,
  type BossMoment,
  bossClips,
  bossPose,
  createBossPose,
  FLINCH_GAP,
  fallenBoss,
  roarEnd,
  weakGlow,
} from './look';
import { bossDrawn, cueRoars, resetRoars } from './roar';

/** How deep the boss goes under the ash (m): past its height. */
const UNDER = 5.6;
/** How far the fallen boss sinks (m) once it has crumbled. */
const FALLEN_UNDER = 2.8;
/**
 * Frames a loaded model is drawn deep under the ground before it is first needed, so its pipelines (its own weak
 * points' among them) are built as the map opens rather than as it surfaces (card M3.C6's first-draw stall).
 */
const WARM_FRAMES = 30;
const WARM_DEPTH = -80;

/** One boss kind's model as loaded. */
interface Model {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  /** The model's clips' actions, in `clips`' order (its motions left out), and their names. */
  readonly actions: THREE.AnimationAction[];
  readonly names: readonly string[];
  readonly clips: BossClips;
  /** Its weak points' lights, in the order of the simulation's weak points (the nodes by name): each node's levels. */
  readonly weak: { value: number }[][];
  readonly own: THREE.Material[];
  /** Its parts drawn one mesh a slot (merge.ts), the weak points' left apart to light alone. */
  readonly body: SkinnedBody;
  current: number;
  /** Frames left to draw it out of sight (`WARM_FRAMES`). */
  warm: number;
}

/** What the screen remembers of one boss kind's body beside the world. */
interface Memory extends BossMoment {
  /** Its slot now (−1: none on the field), the last slot it was seen in, and its body's serial. */
  slot: number;
  seen: number;
  serial: number;
  lastStun: number;
  brokenAt: number[];
  fallenAt: number;
  fx: number;
  fz: number;
  facing: number;
}

function memoryOf(): Memory {
  return {
    attack: undefined,
    now: 0,
    hurtAt: Number.NEGATIVE_INFINITY,
    cycle: 0,
    roarAt: -1,
    roarUntil: -1,
    stunAt: -1,
    stunUntil: -1,
    slot: -1,
    seen: -1,
    serial: -1,
    lastStun: -1,
    brokenAt: [-1, -1, -1, -1, -1, -1],
    fallenAt: -1,
    fx: 0,
    fz: 0,
    facing: 0,
  };
}

const pose = createBossPose();
const fall = { phase: 0, sunk: 0 };

export function BossActor({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const table = session.world.hollow.table;
  const kinds = useMemo(
    () => table.defs.flatMap((def, k) => (def.rank === 'boss' ? [{ def, k }] : [])),
    [table],
  );
  const models = useRef<(Model | null)[]>([]);
  const memory = useMemo(() => kinds.map(memoryOf), [kinds]);

  useEffect(() => {
    let live = true;
    resetRoars();
    models.current = kinds.map(() => null);
    kinds.forEach(({ def }, n) => {
      actorModel(def.asset)
        .then(({ root, clips }) => {
          if (!live || !group.current) return;
          models.current[n] = dress(root, clips, def);
          root.visible = false;
          group.current.add(root);
        })
        .catch((e) => console.error(`the boss ${def.asset} could not be loaded`, e));
    });
    return () => {
      live = false;
      for (const m of models.current) {
        if (!m) continue;
        m.mixer.stopAllAction();
        m.mixer.uncacheRoot(m.root);
        m.root.removeFromParent();
        m.body.dispose();
        for (const own of m.own) own.dispose();
      }
      models.current = [];
    };
  }, [kinds]);

  useFrame((_, dt) => {
    const world = session.world;
    const t = table;
    const now = session.now;
    const back = (1 - session.alpha) * STEP;
    const step = session.paused ? 0 : Math.min(dt, 0.1);
    const drawn = bossDrawn();
    drawn.shown = false;
    cueRoars(world, session.events);
    for (let n = 0; n < kinds.length; n++) {
      const kind = kinds[n]?.k ?? -1;
      const m = memory[n] as Memory;
      // The body of this kind on the field: kept while it lives, else the first found.
      if (
        !(m.slot >= 0 && t.used[m.slot] === 1 && t.kind[m.slot] === kind && t.serial[m.slot] === m.serial)
      ) {
        m.slot = -1;
        for (let i = 0; i < t.count && m.slot < 0; i++) if (t.used[i] === 1 && t.kind[i] === kind) m.slot = i;
      }
      const i = m.slot;
      // Its fall: `hollow_died` at the slot it was last seen in, once the slot is let go (or taken by another body).
      for (const e of session.events) {
        if (e.type !== 'hollow_died' || e.subject !== m.seen || m.seen < 0 || i === m.seen) continue;
        m.fallenAt = e.step;
        m.fx = e.x;
        m.fz = e.z;
      }
      if (i >= 0 && m.serial !== t.serial[i]) {
        m.serial = t.serial[i] ?? -1;
        m.hurtAt = Number.NEGATIVE_INFINITY;
        m.roarAt = m.roarUntil = m.stunAt = m.stunUntil = m.fallenAt = -1;
        m.lastStun = t.stunUntil[i] ?? -1;
        m.brokenAt.fill(-1);
      }
      if (i >= 0) {
        m.seen = i;
        for (const e of session.events) {
          if (e.subject !== i) continue;
          if (e.type === 'hit' && e.step - m.hurtAt > FLINCH_GAP) m.hurtAt = e.step;
          else if (e.type === 'boss_roared') {
            m.roarAt = e.step;
            m.roarUntil = roarEnd(world, e);
          } else if (e.type === 'weak_point_broken') m.brokenAt[e.amount ?? 0] = e.step;
        }
      }
      const model = models.current[n];
      if (!model) continue;
      const { root } = model;
      if (i >= 0) {
        m.facing = t.facing[i] ?? 0;
        // A stun that is not its roar (the roar holds it on the same clock, ending a step before `roarUntil`).
        const stun = t.stunUntil[i] ?? -1;
        if (stun !== m.lastStun) {
          m.lastStun = stun;
          if (stun >= world.step - 1 && stun !== m.roarUntil - 1) {
            m.stunAt = world.step - 1;
            m.stunUntil = stun;
          }
        }
        m.attack = undefined;
        for (const a of world.attacks) if (a.owner === i && !a.struck) m.attack = a;
        const speed = Math.hypot(t.vx[i] ?? 0, t.vz[i] ?? 0);
        m.cycle += step * Math.max(IDLE_RATE, speed / (STRIDE_RADII * (t.radius[i] ?? 1)));
        m.now = now;
        bossPose(model.clips, m, pose);
        root.position.set(
          (t.x[i] ?? 0) - (t.vx[i] ?? 0) * back,
          -UNDER * pose.sink,
          (t.z[i] ?? 0) - (t.vz[i] ?? 0) * back,
        );
        root.rotation.y = m.facing;
        root.visible = pose.sink < 0.999;
        play(model, pose.clip, pose.phase);
        const open = (world.hollow.boss.openFor[i] ?? -1) >= 0 ? weakLeft(world, i) : null;
        drawn.weak.length = 0;
        for (let k = 0; k < model.weak.length; k++) {
          const level = weakGlow(now, open ? (open[k] ?? 0) : undefined, m.brokenAt[k] ?? -1);
          for (const light of model.weak[k] ?? []) light.value = level;
          drawn.weak.push(level);
        }
        drawn.shown = root.visible;
        drawn.clip = model.names[pose.clip] ?? '';
        drawn.sink = pose.sink;
      } else if (m.fallenAt >= 0 && fallenBoss(now - m.fallenAt, fall)) {
        root.position.set(m.fx, -FALLEN_UNDER * fall.sunk, m.fz);
        root.rotation.y = m.facing;
        root.visible = true;
        play(model, model.clips.die, fall.phase);
        for (const node of model.weak) for (const light of node) light.value = 0;
        drawn.shown = true;
        drawn.clip = model.names[model.clips.die] ?? '';
        drawn.sink = fall.sunk;
      } else if (model.warm > 0) {
        model.warm--;
        root.position.set(0, WARM_DEPTH, 0);
        root.visible = true;
        play(model, model.clips.move, 0);
      } else root.visible = false;
    }
  });

  return <group ref={group} name="boss" />;
}

/** Its weak points' share left while open, as the simulation holds them. */
function weakLeft(world: World, i: number): readonly number[] {
  const points =
    world.hollow.table.defs[world.hollow.table.kind[i] ?? 0]?.phases?.[world.hollow.boss.phase[i] ?? -1]
      ?.weakPoints;
  const health = points?.health ?? 1;
  return weakPointsOf(world, i).map((h) => h / health);
}

/** Sets the model at `clip` (−1: none) `phase` of the way through. */
function play(model: Model, clip: number, phase: number): void {
  if (clip !== model.current) {
    model.actions[model.current]?.stop();
    model.actions[clip]?.play();
    model.current = clip;
  }
  const action = model.actions[clip];
  if (action) action.time = Math.min(Math.max(phase, 0), 0.9999) * action.getClip().duration;
  model.mixer.update(0);
}

/** The model made ready: its actions, its clips by name, its weak points each with lights of their own. */
function dress(root: THREE.Object3D, all: readonly THREE.AnimationClip[], def: Enemy): Model {
  const mixer = new THREE.AnimationMixer(root);
  const clips = all.filter((c) => !c.name.startsWith('motion/'));
  const names = clips.map((c) => c.name);
  const actions = clips.map((c) => mixer.clipAction(c));
  // The weak points: the nodes named `weak…`, in their names' order (left before right); each node's glow parts get
  // a material of their own, one a slot, so one blister lights alone.
  const nodes: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name.startsWith('weak')) nodes.push(o);
    // Never culled: drawn while it warms out of sight (`WARM_FRAMES`); one body, a handful of draws.
    o.frustumCulled = false;
  });
  nodes.sort((a, b) => a.name.localeCompare(b.name));
  const own: THREE.Material[] = [];
  const weak = nodes.map((node) => {
    const levels: { value: number }[] = [];
    const bySlot = new Map<MaterialSlot, THREE.Material>();
    node.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const slot = (mesh.material as THREE.Material | undefined)?.name as MaterialSlot | undefined;
      if (!mesh.isMesh || !slot || !isGlow(slot)) return;
      let material = bySlot.get(slot);
      if (!material) {
        // An imported rework's blister keeps its texture (card M5.B7).
        const made = slotMaterial(slot, mapOf(mesh.material));
        material = made.material;
        // Named apart from its slot, so the merge by slot leaves it to be drawn (and lit) alone.
        material.name = `${slot}#${node.name}`;
        bySlot.set(slot, material);
        own.push(material);
        if (made.level) levels.push(made.level);
      }
      mesh.material = material;
      // A light casts no shadow (merge.ts): the blister sits on the body, whose shadow holds it.
      mesh.castShadow = false;
    });
    return levels;
  });
  // The rest of it wears a hide of its own (library.ts), one a material.
  const hides = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const from = mesh.material as THREE.Material | undefined;
    const slot = from?.name as MaterialSlot | undefined;
    if (!mesh.isMesh || !from || !slot || slot.includes('#') || isGlow(slot)) return;
    let material = hides.get(from);
    if (!material) {
      const made = slotMaterial(slot, mapOf(from), undefined, mesh.geometry.hasAttribute('_mend')).material;
      hide(made);
      material = made;
      hides.set(from, material);
      own.push(material);
    }
    mesh.material = material;
  });
  const body = skinBySlot(root);
  return {
    root,
    mixer,
    actions,
    names,
    clips: bossClips(def, names),
    weak,
    own,
    body,
    current: -1,
    warm: WARM_FRAMES,
  };
}
