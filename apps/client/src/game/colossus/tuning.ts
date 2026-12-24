// The colossus's motion on screen in one table (card M0.C4, docs/systems/client.md#the-colossus): what the
// client adds to the simulation's gait. The simulation decides where each foot stands and when it lands; these
// numbers only say how it looks.
import { SCENE } from '../../rendering/palette';

export const COLOSSUS_MOTION = {
  /** A foot rises at mid-swing by this share of its joint's height (the front fists ~0.9 m, the hind feet ~0.5). */
  liftShare: 0.09,
  /** The `idle` clip's period, s (the core swells, the head turns). The `walk` clip is keyed to the stride. */
  idlePeriod: 4,
  /** The dust ring at each footfall: its rings in the pool, its life (s), its radius from and to (m), opacity. */
  dust: { rings: 8, seconds: 0.9, from: 0.8, to: 3.4, opacity: 0.55, colour: SCENE.ruin },
  /**
   * The light camera shake at each footfall: its height (m) at the colossus, its life (s) and beat (Hz), and the
   * distance from the Wayfarer at which it has faded to nothing (m). Never with reduced motion.
   */
  shake: { amp: 0.09, seconds: 0.35, hz: 13, range: 40 },
  /** Parts between the camera and the Wayfarer: faded to this opacity, at this rate (/s), when the line to the
   * Wayfarer crosses the part's box shrunk to this share (its edges may overlap the Wayfarer unfaded). */
  fade: { opacity: 0.28, rate: 8, shrink: 0.75 },
  /** The point of the Wayfarer the line of sight aims at (m above the ground). */
  sightHeight: 1,
} as const;
