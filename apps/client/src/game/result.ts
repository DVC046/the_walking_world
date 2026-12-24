// A journey's end for the result screen (card M1.C4, docs/systems/journey.md#the-end-of-a-map): the map's summary when
// it has ended (`world.objective.summary`), else the counts so far as a journey left from the pause. No three, no React.
import type { World } from '@ww/game-core';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import type { JourneyResult } from '../app/flow';

/** Real time between the map's end and the result screen (ms): the arrival or the fall is seen first. */
export const END_BEAT_MS = 2400;

export function resultOf(world: World, map: string | null): JourneyResult {
  const o = world.objective;
  const s = o.summary;
  const c = world.colossus;
  return {
    outcome: s ? s.outcome : 'left',
    ...(s?.fell ? { fell: s.fell } : {}),
    map,
    seconds: Math.floor((s ? s.steps : world.step) / STEPS_PER_SECOND),
    defeated: s ? s.defeated : o.defeated,
    lifted: s ? s.lifted : o.lifted,
    zonesBroken: s ? s.zonesBroken : o.zonesBroken,
    vitality: s ? s.vitality : Math.max(0, Math.ceil(c.vitality)),
    maxVitality: c.maxVitality,
    zones: c.zones.map((z) => ({ zone: z.zone, broken: z.broken })),
  };
}
