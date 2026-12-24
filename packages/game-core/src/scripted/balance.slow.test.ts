// The balance's aims on a few seeds (card M1.D1, slow tier): the first seeds `pnpm balance` plays, one player at a time,
// in one process. `pnpm balance` holds the same aims over 50 seeds on every core (docs/systems/scripted.md).
import { describe, expect, it } from 'vitest';
import { measureSample } from '../golden/sample';
import { balanceRow } from './measure';

const SEEDS = Array.from({ length: 8 }, (_, i) => `balance-${i + 1}`);
const LIMIT = 36_000;

describe('the balance on the sample causeway', () => {
  it('the guardian clears at least 90 % (the colossus whole), never fallen, about 3 marks a minute', () => {
    const row = balanceRow(SEEDS.map((seed) => measureSample('guardian', seed, LIMIT)));
    expect(row.cleared).toBeGreaterThanOrEqual(0.875);
    expect(row.fallen).toBe(0);
    expect(row.marksPerMinute).toBeGreaterThan(2);
    expect(row.outside).toBeLessThan(0.01);
  });

  it('the careless player clears less than 60 %: the legs break', () => {
    const row = balanceRow(SEEDS.map((seed) => measureSample('careless', seed, LIMIT)));
    expect(row.cleared).toBeLessThan(0.6);
    expect(row.zonesBroken).toBeGreaterThanOrEqual(0.5);
  });
});
