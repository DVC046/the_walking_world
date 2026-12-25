// A hit on the Wayfarer on screen (card M1.C1, docs/game/compendium/effects.md): the screen's edge flashes red and
// fades (the knockback is the simulation's). The edge is a DOM layer over the canvas (`HurtEdge`, in the play
// screen); the canvas drives its opacity each frame by reference (`HurtFlash`), never through React state.
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { type CombatFeed, drawn, hurtEdge } from './feed';
import './effects.css';

/** The edge at its reddest (it frames the fight, never hides it). */
const EDGE_PEAK = 0.85;
/**
 * The edge is drawn a breath above nothing for the screen's first frames (card M3.D3): Chrome rasters a layer only once
 * it shows, and its gradient's first paint builds a GPU pipeline then (120–150 ms on WebGPU), at the first hit.
 */
const WARM = { frames: 60, opacity: 0.01 };

export interface EdgeHold {
  el: HTMLElement | null;
}

/** The red edge over the game (under the controls and the bar). */
export function HurtEdge({ hold }: { hold: EdgeHold }) {
  return (
    <div
      className="ww-hurt-edge"
      data-testid="hurt-edge"
      aria-hidden="true"
      ref={(el) => {
        hold.el = el;
      }}
    />
  );
}

export function HurtFlash({ feed, hold }: { feed: CombatFeed; hold: EdgeHold }) {
  const hurtAt = useRef(Number.NEGATIVE_INFINITY);
  const shown = useRef(-1);
  const frames = useRef(0);
  useFrame(() => {
    for (const e of feed.events) if (e.type === 'wayfarer_hurt') hurtAt.current = e.step;
    const o = EDGE_PEAK * hurtEdge(feed.now, hurtAt.current);
    drawn.hurt = o;
    // Written only when it changes: a style write per frame would cost a layout check for nothing.
    const warming = frames.current++ < WARM.frames;
    const rounded = Math.max(Math.round(o * 100) / 100, warming ? WARM.opacity : 0);
    if (hold.el && rounded !== shown.current) {
      hold.el.style.opacity = String(rounded);
      shown.current = rounded;
    }
  });
  return null;
}
