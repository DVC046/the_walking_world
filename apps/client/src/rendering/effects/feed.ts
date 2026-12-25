// What the combat effects read each frame (docs/systems/effects.md): the world, the events of the
// steps run since the last frame and the time drawn, in steps. The session gives it (game/session.ts); the effects
// never write it. `effectStats` counts what they drew, for the dev handle and the e2e (no three here).
import type { SimEvent, World } from '@ww/game-core';

export interface CombatFeed {
  readonly world: World;
  readonly events: readonly SimEvent[];
  /** The time drawn, in steps (`Session.now`). */
  readonly now: number;
  readonly paused: boolean;
}

/** What the combat effects drew in the last frame. */
export interface EffectStats {
  /** Warnings on the ground. */
  telegraphs: number;
  /** Of them, the colossus's help filled with a grid (the settings' colour-blind safe patterns, M5.C2). */
  gridded: number;
  /** Blade arcs and bursts fading. */
  trails: number;
  /** Ash and wisps. */
  particles: number;
  /** The hurt edge's opacity, 0 to 1. */
  hurt: number;
  /** The Mark's look (card M1.C2): its aim, its sigil, a failed mark's sign. */
  marks: number;
  /** The colossus's blows and the skills' traces fading: impacts, craters, debris, sweep dust, dash streaks. */
  blows: number;
  /** The colossus's fists glowing through a slam's wind-up. */
  fists: number;
  /** The Wake's ring brightness (card M2.C1): at rest, brighter after a crossing; 0 before it is drawn. */
  ring: number;
  /** The route's dashes drawn ahead of the colossus after leaving the Wake. */
  route: number;
  /** The recall's tether while held and its streak after a pull. */
  tether: number;
  /** The sites (card M2.C3): their columns of light drawn, a find's gold burst running, the sites' models loaded. */
  columns: number;
  burst: number;
  sites: number;
  /** Pickups drawn lying or drifting, and the relic in hand (1) or not (0). */
  pickups: number;
  relic: number;
  /** The spits (card M3.C3): balls drawn (in a mouth or in flight), landing rings glowing, screams' waves running. */
  projectiles: number;
  landings: number;
  screams: number;
  /** The world's spits not yet landed (in a mouth or flying) and those flying: each should have its landing ring. */
  underWay: number;
  flying: number;
  /** Hollow drawn running a charge (card M5.C4): its strike clip over the simulation's run, ending on the strike. */
  runs: number;
  /**
   * The colossus's growth (card M4.C6): attachments worn on the walking body, turrets standing and dimmed (their zone
   * broken), turret bolts in flight and flashes on their sockets, pulse rings spreading and heals shown, trail lines glowing.
   */
  worn: number;
  turrets: number;
  dimmed: number;
  bolts: number;
  flashes: number;
  pulses: number;
  heals: number;
  lines: number;
}

/** Written by the effects each frame, field by field (no object per frame); read through `effectStats`. */
export const drawn: EffectStats = {
  telegraphs: 0,
  gridded: 0,
  trails: 0,
  particles: 0,
  hurt: 0,
  marks: 0,
  blows: 0,
  fists: 0,
  ring: 0,
  route: 0,
  tether: 0,
  columns: 0,
  burst: 0,
  sites: 0,
  pickups: 0,
  relic: 0,
  projectiles: 0,
  landings: 0,
  screams: 0,
  underWay: 0,
  flying: 0,
  runs: 0,
  worn: 0,
  turrets: 0,
  dimmed: 0,
  bolts: 0,
  flashes: 0,
  pulses: 0,
  heals: 0,
  lines: 0,
};

export function effectStats(): EffectStats {
  return { ...drawn };
}

/** Steps a hit on the Wayfarer reddens the screen's edge. */
export const HURT_EDGE_STEPS = 24;

/** The hurt edge's opacity at `now`, the Wayfarer last hurt at `hurtAt` (steps). */
export function hurtEdge(now: number, hurtAt: number): number {
  const since = now - hurtAt;
  return since >= 0 && since < HURT_EDGE_STEPS ? 1 - since / HURT_EDGE_STEPS : 0;
}

/** A number in [0, 1) from an integer (the effects' scatter: no `Math.random`, the same burst for the same event). */
export function scatter(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}
