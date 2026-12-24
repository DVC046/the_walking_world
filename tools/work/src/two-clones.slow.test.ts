// Two people on one main, the longer story (docs/project/collaboration.md#talking and
// #the-same-card-twice): the guard, park and share, questions and replies, waits, lost claims.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Team } from './clones.ts';

const team = new Team();
const { alice, bob } = team;
afterAll(() => team.dispose());
beforeAll(() => {
  expect(team.work(alice, 'claim', 'M9.A1').status).toBe(0);
  expect(team.work(alice, 'claim', 'M9.A2').status).toBe(0);
  team.sync(bob);
});

describe('two clones on one main', () => {
  it("the guard refuses commits on someone else's card; park, ask, share and unpark resolve it", () => {
    team.commitFile(bob, 'src/a1/bob.txt', 'feat(M9.A1): bob worked on the wrong card');
    const refused = team.git(bob, 'push', 'origin', 'HEAD:main');
    expect(refused.status).not.toBe(0);
    expect(refused.out).toContain('M9.A1 is claimed by alice');
    expect(team.git(team.bare, 'log', '--oneline', 'main').out).not.toContain('wrong card');
    expect(team.sync(bob)).toContain('the push will be refused');

    expect(team.work(bob, 'park', 'M9.A1').status).toBe(0);
    const parked = join(bob.dir, '.work', 'parked', 'M9.A1');
    expect(readdirSync(parked).some((f) => f.endsWith('.patch'))).toBe(true);
    expect(team.unpushed(bob)).toBe('');

    const aliceSees = team.sync(alice);
    expect(aliceSees).toContain('new for you');
    expect(aliceSees).toMatch(/bob → alice · M9\.A1 .*parked/);

    expect(team.work(alice, 'share', 'M9.A1', 'bob').status).toBe(0);
    team.sync(bob);
    expect(team.work(bob, 'unpark', 'M9.A1').status).toBe(0);
    expect(existsSync(parked)).toBe(false);
    expect(team.git(bob, 'push', 'origin', 'HEAD:main').status).toBe(0);
    expect(team.git(team.bare, 'log', '--oneline', 'main').out).toContain('wrong card');
  });

  it('questions and replies reach the other side on their next sync', () => {
    const asked = team.work(bob, 'ask', 'alice', 'Where should the claims helper live?', '--card', 'M9.A1');
    expect(asked.status).toBe(0);
    const id = asked.out.match(/bob-[0-9a-f]{4}/)?.[0] as string;
    expect(id).toBeTruthy();
    expect(team.work(alice, 'board').out).not.toContain(id);
    expect(team.sync(alice)).toContain(id);
    expect(team.work(alice, 'board').out).toContain(`? ${id}`);

    expect(team.work(alice, 'reply', id, 'In tools/work/src/guard.ts').status).toBe(0);
    const bobSees = team.sync(bob);
    expect(bobSees).toContain(`re ${id}`);
    expect(bobSees).toContain('In tools/work/src/guard.ts');
    expect(team.work(bob, 'board').out).not.toContain(`? ${id}`);
  });

  it('a wait shows on the board and closes when the card it waits on is done', () => {
    expect(team.work(bob, 'claim', 'M9.A3').status).toBe(0);
    expect(team.work(bob, 'wait', 'M9.A3', '--on', 'M9.A2', 'I need the claim format from A2').status).toBe(
      0,
    );
    expect(team.work(bob, 'board').out).toMatch(/M9\.A3 .*⏸ waits on M9\.A2/);
    expect(team.sync(alice)).toMatch(/waits on M9\.A2/);

    expect(team.work(alice, 'done', 'M9.A2', '--summary', 'the claim format').status).toBe(0);
    team.sync(bob);
    expect(team.work(bob, 'board').out).not.toMatch(/⏸ waits on M9\.A2/);
  });

  it('a claim that changes hands is reported on the next sync', () => {
    // Alice releases bob's claim by force; a take-over reads the same to bob.
    expect(team.work(alice, 'release', 'M9.A3', '--force').status).toBe(0);
    expect(team.sync(bob)).toContain('your claim on M9.A3 changed: released by someone else');
  });
});
