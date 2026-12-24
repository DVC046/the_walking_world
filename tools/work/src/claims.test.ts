// The claim lock between two clones of one main (docs/project/collaboration.md#the-loop).
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { cliLine, Team } from './clones.ts';

const team = new Team();
const { alice, bob } = team;
afterAll(() => team.dispose());

describe('claims between two clones', () => {
  it('a claim is a lock: the second claimant is refused', () => {
    expect(team.work(alice, 'claim', 'M9.A1').status).toBe(0);
    const second = team.work(bob, 'claim', 'M9.A1');
    expect(second.status).toBe(1);
    expect(second.out).toContain('M9.A1 is claimed by alice');
    expect(team.onMain('work/claims/M9.A1.md')).toContain('by: alice');
  });

  it('a race: a claim that lands during the push takes the card, and the slower claim is taken back', () => {
    // During bob's push (after his sync and commit), alice claims the same card once. The guard then
    // passes bob's claim commit (it names no card scope), so it is main itself that refuses the push.
    const once = join(team.tmp, 'race-once').replace(/\\/g, '/');
    const claimed = join(team.tmp, 'alice-claimed').replace(/\\/g, '/');
    writeFileSync(once, '');
    team.hook(
      bob,
      `if [ -f "${once}" ]; then rm "${once}"; ${cliLine(alice, 'claim M9.A2')} >/dev/null 2>&1; touch "${claimed}"; fi`,
    );
    const slower = team.work(bob, 'claim', 'M9.A2');
    team.hook(bob, '');
    expect(existsSync(claimed)).toBe(true);
    expect(slower.status).toBe(1);
    expect(slower.out).toContain('someone changed the same record first');
    expect(team.onMain('work/claims/M9.A2.md')).toContain('by: alice');
    // Nothing of bob's claim is left: no commit waiting to be pushed, no file.
    expect(team.unpushed(bob)).toBe('');
    expect(existsSync(join(bob.dir, 'work', 'claims', 'M9.A2.md'))).toBe(false);
    team.sync(bob);
    expect(team.work(bob, 'show', 'M9.A2').out).toContain('[claimed: alice');
  });

  it('the same name in another clone (slot) does not hold the card', () => {
    const twin = { ...alice, dir: bob.dir, slot: 3 };
    const claim = team.work(twin, 'claim', 'M9.A1');
    expect(claim.status).toBe(1);
    expect(claim.out).toContain('in slot 0: another clone of yours');
  });
});
