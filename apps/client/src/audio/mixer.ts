// The mix (docs/systems/audio.md#in-the-game): three buses, the music, the effects and the colossus, each at its volume,
// through one mute into the synthesiser's output. The settings' three volumes and mute come in by `setVolumes` (card
// M5.C2 keeps them in the profile); mute is at once, never a fade. A cue's group picks its bus: the colossus's to its
// own, every other to the effects'. Made on first use, after a touch (synth.ts): before it, no bus and no sound.
import type { SoundGroup } from '@ww/shared/schemas';
import { audio } from './synth';

export type Bus = 'music' | 'effects' | 'colossus';

/** The three volumes (0 to 1) and the mute. */
export interface Volumes {
  music: number;
  effects: number;
  colossus: number;
  muted: boolean;
}

export const DEFAULT_VOLUMES: Volumes = { music: 0.7, effects: 1, colossus: 1, muted: false };

let volumes: Volumes = { ...DEFAULT_VOLUMES };
let nodes: { ctx: AudioContext; mute: GainNode; buses: Record<Bus, GainNode> } | null = null;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : 1);

/** The bus a cue of this group plays on. */
export function busOf(group: SoundGroup): Bus {
  return group === 'colossus' ? 'colossus' : 'effects';
}

function apply(): void {
  if (!nodes) return;
  const now = nodes.ctx.currentTime;
  const at = (param: AudioParam, v: number): void => {
    param.cancelScheduledValues(now);
    param.setValueAtTime(v, now);
  };
  at(nodes.mute.gain, volumes.muted ? 0 : 1);
  for (const bus of ['music', 'effects', 'colossus'] as const) at(nodes.buses[bus].gain, volumes[bus]);
}

/** Sets the volumes and the mute (any part of them); heard at once. */
export function setVolumes(patch: Partial<Volumes>): void {
  volumes = {
    music: clamp01(patch.music ?? volumes.music),
    effects: clamp01(patch.effects ?? volumes.effects),
    colossus: clamp01(patch.colossus ?? volumes.colossus),
    muted: patch.muted ?? volumes.muted,
  };
  apply();
}

export function currentVolumes(): Volumes {
  return { ...volumes };
}

/** A bus to play into, made with the others on first use; null before the first touch (or without Web Audio). */
export function bus(name: Bus): AudioNode | null {
  const a = audio();
  if (!a) return null;
  if (!nodes || nodes.ctx !== a.ctx) {
    const mute = a.ctx.createGain();
    mute.connect(a.out);
    const make = (): GainNode => {
      const g = a.ctx.createGain();
      g.connect(mute);
      return g;
    };
    nodes = { ctx: a.ctx, mute, buses: { music: make(), effects: make(), colossus: make() } };
    apply();
  }
  return nodes.buses[name];
}
