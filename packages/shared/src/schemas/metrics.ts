// The playtest numbers (card M5.D3, docs/systems/settings.md#playtest-numbers): one summary per map played, sent only
// when the player opted in and the build names an address (`VITE_METRICS_URL`). Anonymous: a random id per install,
// no name, no device. The measures answer docs/game/16-design-guidance.md#what-we-measure. A change of shape raises
// METRICS_VERSION: whoever reads them tells the versions apart.
import { z } from 'zod';
import { ContentId } from './common';

export const METRICS_VERSION = 1;

/** The longest input log a summary carries as its replay, in characters; a longer one is left out. */
export const METRICS_MAX_LOG = 200_000;

const count = z.number().int().min(0);
const share = z.number().min(0).max(1);
const seconds = z.number().min(0);

/** What a map's replay needs beside the build and the map: the seed, the start it carried in, the log and its hash. */
export const MetricsReplay = z
  .object({
    seed: z.string().max(200),
    start: z
      .object({
        wayfarer: ContentId,
        colossus: ContentId,
        upgrades: z.array(ContentId).optional(),
        boons: z.array(ContentId).optional(),
        vitality: z.number().min(0).optional(),
        discovered: z.array(ContentId).optional(),
        lessonsSeen: z.array(ContentId).optional(),
      })
      .strict(),
    steps: count,
    log: z.string().max(METRICS_MAX_LOG),
    hash: z.string().max(64),
  })
  .strict();
export type MetricsReplay = z.infer<typeof MetricsReplay>;

/** One map played, in brief. */
export const MapMetrics = z
  .object({
    v: z.literal(METRICS_VERSION),
    /** The install's random id (not the profile, not the device). */
    id: z.string().regex(/^[0-9a-f-]{16,36}$/),
    /** The build's version. */
    build: z.string().max(40),
    map: ContentId,
    /** The map's place in its journey: `leg` of `legs` (a quick journey: 0 of 1). */
    leg: count,
    legs: z.number().int().min(1),
    /** Left: the player left from the pause before the map ended. */
    outcome: z.enum(['completed', 'fallen', 'left']),
    /** What fell, for a fallen map. */
    fell: z.enum(['wayfarer', 'colossus']).optional(),
    /** The map's length. */
    seconds,
    /** Marks placed, and those placed in a fight; the seconds of fighting (a Hollow near the Wayfarer or the colossus). */
    marks: count,
    fightMarks: count,
    fightSeconds: seconds,
    /** The shares of the map's steps with no fight near, outside the Wake, and beyond its far distance. */
    quiet: share,
    outside: share,
    far: share,
    recalls: count,
    sites: count,
    /** The supports that fired at least once, by id. */
    supports: z.array(ContentId).max(16),
    /** The upgrades and boons held at the end. */
    upgrades: count,
    boons: count,
    /** The frame: the mean of the seconds' means and the slowest frame seen, in ms (0: no frame measured). */
    frameMs: seconds,
    worstMs: seconds,
    /** A fallen map's replay (the debt's bug report): the build replays it to the same hash. */
    replay: MetricsReplay.optional(),
  })
  .strict();
export type MapMetrics = z.infer<typeof MapMetrics>;
