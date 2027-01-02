// The colossus's motion on screen in one table (card M0.C4, docs/systems/client.md#the-colossus): what the
// client adds to the simulation's gait. The simulation decides where each foot stands and when it lands; these
// numbers only say how it looks.

export const COLOSSUS_MOTION = {
  /** A foot rises at mid-swing by this share of its joint's height (the front fists ~0.9 m, the hind feet ~0.5). */
  liftShare: 0.09,
  /** The `idle` clip's period, s (the core swells, the head turns). The `walk` clip is keyed to the stride. */
  idlePeriod: 4,
  /** Its look at the Wayfarer: how fast it follows (per s), how far the head turns aside and bows (rad). */
  gaze: { rate: 1.8, yaw: 0.62, pitch: 0.26 },
  /** The dust a footfall drives out: its puffs, how fast they go (m/s), their life (s), size (m) and thickness. */
  dust: { puffs: 9, out: 3.2, seconds: 1.3, size: 1.05, thick: 0.42 },
  /**
   * The light camera shake at each footfall: its height (m) at the colossus, its life (s) and beat (Hz), and the
   * distance from the Wayfarer at which it has faded to nothing (m). Never with reduced motion.
   */
  shake: { amp: 0.09, seconds: 0.35, hz: 13, range: 40 },
  /** The window through the body (camera/window.ts) opens and shuts at this rate (/s), when the line to what it hides
   * crosses a part's box shrunk to this share (its edges may overlap the Wayfarer with the window shut). */
  fade: { rate: 9, shrink: 0.95 },
  /** The core's light on the ground: how far ahead of the body's centre (m), and how strong. */
  core: { ahead: 2.5, pool: 0.85 },
  /** The point of the Wayfarer the line of sight aims at (m above the ground). */
  sightHeight: 1,
} as const;
