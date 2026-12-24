// The screen classes (docs/adr/0008-layouts-by-screen-class.md): phone, tablet and desktop from the
// viewport, each with a layout of its own; the portrait phone is the reference. The shell writes both
// on `.ww-app` (`data-class`, `data-layout`), where CSS reads them; a HUD reads the store for what it
// renders where.
import { create } from 'zustand';

export type ScreenClass = 'phone' | 'tablet' | 'desktop';

/**
 * How a screen lays itself out: `column` the upright phone (the world above, the controls in the
 * bottom 40%); `sideways` the phone held sideways (the world across, controls at both thumbs); `wide`
 * the upright tablet (the phone's order with room to breathe); `docked` the desktop and the sideways
 * tablet (the world in the centre, docks at its sides).
 */
export type Layout = 'column' | 'sideways' | 'wide' | 'docked';

/** A short side under this is a phone, in CSS px (a phone held either way). */
export const PHONE_UNDER = 600;
/** Wider than a phone and under this width is a tablet; beyond it, a desktop. */
export const TABLET_UNDER = 1100;

export function screenClassOf(width: number, height: number): ScreenClass {
  if (Math.min(width, height) < PHONE_UNDER) return 'phone';
  return width < TABLET_UNDER ? 'tablet' : 'desktop';
}

export function layoutOf(width: number, height: number): Layout {
  const cls = screenClassOf(width, height);
  if (cls === 'phone') return height >= width ? 'column' : 'sideways';
  return cls === 'tablet' && height >= width ? 'wide' : 'docked';
}

export interface ScreenState {
  cls: ScreenClass;
  layout: Layout;
}

const measure = (): ScreenState => {
  const width = typeof window === 'undefined' ? 390 : window.innerWidth;
  const height = typeof window === 'undefined' ? 844 : window.innerHeight;
  return { cls: screenClassOf(width, height), layout: layoutOf(width, height) };
};

export const useScreen = create<ScreenState>(measure);

/** Follows the window's size (the shell calls it once); returns the unsubscribe. */
export function watchScreen(): () => void {
  const update = () => {
    const next = measure();
    const now = useScreen.getState();
    if (next.cls !== now.cls || next.layout !== now.layout) useScreen.setState(next);
  };
  update();
  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
}
