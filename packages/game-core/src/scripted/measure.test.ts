// The scripted players' measures (card M1.D1): a measured run is the golden run it plays (the same log, the same
// hash), its numbers agree with the world it ends in, and a balance row sums runs as the table says.
import { describe, expect, it } from 'vitest';
import careless from '../golden/causeway_careless.json';
import guardian from '../golden/causeway_guardian.json';
import { type GoldenRun, PLAYERS, sampleOptions } from '../golden/sample';
import { hashWorld } from '../hash';
import { run } from '../run';
import { balanceRow, playOut, type RunMeasure } from './measure';

function measured(file: GoldenRun) {
  const options = sampleOptions(file.seed, file.start, file.encounter);
  return { options, ...playOut(options, PLAYERS[file.player](file.seed), file.limit) };
}

describe('a measured run', () => {
  it('is its golden run, and its log replays to its hash', () => {
    for (const file of [guardian, careless] as GoldenRun[]) {
      const { options, world, log, measure } = measured(file);
      expect(log).toBe(file.log);
      expect(hashWorld(world)).toBe(file.hash);
      expect(run({ ...options, log }).hash).toBe(file.hash);
      expect(measure.steps).toBe(file.steps);
      expect(measure.end).toBe(world.objective.summary?.outcome);
      expect(measure.zonesBroken).toBe(world.objective.zonesBroken);
      expect(measure.defeated).toBe(world.objective.defeated);
      expect(measure.recalls).toBe(world.recall.count);
      expect(measure.lowestVitality).toBeLessThanOrEqual(
        world.colossus.vitality / world.colossus.maxVitality,
      );
    }
  });

  it('tells the guardian from the careless player', () => {
    const g = measured(guardian as GoldenRun).measure;
    const c = measured(careless as GoldenRun).measure;
    expect(g).toMatchObject({ end: 'completed', cleared: true, zonesBroken: 0, lifted: 0 });
    expect(g.marks).toBeGreaterThan(0);
    expect(g.outside).toBe(0);
    expect(c.cleared).toBe(false);
    expect(c.zonesBroken).toBeGreaterThanOrEqual(1);
    expect(c.marks).toBe(0);
    expect(c.lowestVitality).toBeLessThan(g.lowestVitality);
  });
});

function aRun(over: Partial<RunMeasure>): RunMeasure {
  return {
    seed: 's',
    end: 'completed',
    cleared: true,
    steps: 3600,
    damageTaken: 10,
    lowestVitality: 0.8,
    marks: 3,
    lifted: 0,
    zonesBroken: 0,
    defeated: 50,
    outside: 0,
    recalls: 0,
    quiet: 0.5,
    fightMarks: 2,
    ...over,
  };
}

describe('a balance row', () => {
  it('shares, medians of the completed runs, means and marks over all the minutes', () => {
    const row = balanceRow([
      aRun({}),
      aRun({ steps: 7200, marks: 9, lowestVitality: 0.6, recalls: 2 }),
      aRun({
        end: 'fallen',
        fell: 'colossus',
        cleared: false,
        steps: 1800,
        lowestVitality: 0,
        zonesBroken: 1,
      }),
      aRun({ end: 'unfinished', cleared: false, steps: 1800, marks: 0, lowestVitality: 0.6, zonesBroken: 1 }),
    ]);
    expect(row).toMatchObject({ runs: 4, completed: 0.5, cleared: 0.5, fallen: 0.25, medianSeconds: 90 });
    expect(row.lowestVitality).toBeCloseTo(0.5);
    expect(row.worstVitality).toBe(0);
    expect(row.zonesBroken).toBe(0.5);
    expect(row.recalls).toBe(0.5);
    // 15 marks over 14,400 steps: 4 minutes.
    expect(row.marksPerMinute).toBeCloseTo(15 / 4);
    // 8 marks in a fight over half of those 4 minutes.
    expect(row.quiet).toBe(0.5);
    expect(row.fightMarksPerMinute).toBeCloseTo(8 / 2);
  });

  it('is empty without runs', () => {
    const row = balanceRow([]);
    expect(row.runs).toBe(0);
    expect(row.cleared).toBe(0);
    expect(row.medianSeconds).toBeNaN();
    expect(row.marksPerMinute).toBe(0);
  });
});
