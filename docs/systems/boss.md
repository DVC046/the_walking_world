# The boss

`hollow/boss/` (M3.A4a; the Ashen Maw, docs/game/08-enemies.md#the-ashen-maw), in the Hollow's
step (hollow.md#the-step). A body of rank `boss` keeps a row beside the table
(`world.hollow.boss`, made again when a new body takes the slot): its **phase** (−1: its own attacks, else an index into
its `phases`), a **clock per attack kind** (`ready`) and its **weak points**. Its aim is the table's (the Maw: aggro 0,
so the colossus's legs, the nearest foot, whatever the Wayfarer does).

- **`runBosses`**, before any body steers: what it lost since the last step wears its open weak points (below); then,
  it moves into its next phase when its health has fallen below it (`phases.ts`: #phases).
- **Its attacks** (`chooseBossAttack`), when nothing of its own runs: the first of its phase's list (the data's order)
  whose clock has come and whose target is in reach. The **maul** when on the colossus and its edge is within
  `MAUL_START` (1 m) of the foot's (a circle of the maul's `radius` at the foot, the data's zone and stability); the **ring**
  when the Wayfarer's centre is within `RING_START` (90 %) of its radius; the **leap** (it burrows) to where the
  Wayfarer stands, beyond `BURROW_MIN` (6 m, the ring's) and within `BURROW_START` (90 %) of its range, no sight needed;
  it flies like any leap. Other kinds are not a boss's. Each rests only its warning; its kind's `cooldown` runs from the
  strike.
- **Weak points** (`boss/weak.ts`): in a phase that has them, a maul's warning is the rear, `max(warn, open)`, and opens
  them (`weak_point_opened`: `subject` the slot, `amount` the count): each at the data's `health`, the boss's `taken`
  `WEAK_TAKEN` (1.5) meanwhile, so every blow (blade, Arc Burst, the colossus's) takes half again. What it loses wears
  the first whole one; one broken (`weak_point_broken`, `amount` its index) cancels the maul, stuns it `WEAK_STUN`
  (120 steps) and shuts them all. The strike, or a maul cancelled another way, shuts them. `weakPointsOf(world, i)`:
  each one's health while open (the client's glow).
- **Groundbreaker** interrupts a maul's warning and stuns it by its data (colossus.md#combat; a boss's mass keeps it
  where it stands).

## Phases

`boss/phases.ts` (M3.A4b). A boss moves into its next phase (one at a time, in order, never back) when its health has
fallen below the phase's `below`, and only between its attacks: never while one of its own runs (its warning, strike or
rest; a maul's rear with its weak points included) nor while it stands stunned or roaring. Entering it, it **roars**:
it stands and starts nothing for the phase's `roar` steps (its stun's clock, so Groundbreaker's and a sac's hold the
same way; `boss_roared` at it, `subject` its slot, `amount` the phase's index) and calls the phase's **adds**, each
group round a spot on its edge of the colossus's way as the encounter's groups enter (`sendGroup`, the cap holding),
from the stream `adds:<slot>:<phase>:<group>`. Fallen below 30 % at once, it roars into the second phase, then into
the third once that roar is over. The adds' kinds join the Hollow's table after the script's own (`createWorld`).

Its row is hashed only for the bosses in use, so maps without one keep their hashes.

## Tests

`hollow/boss/boss.test.ts`: the maul's circle at the foot warned its 75 steps, standing, the legs struck on its last
step, again only after its clock; the stability worn; the legs kept whatever the Wayfarer does, the ring warned round it
and hurting them once; below 60 % the rear opens two weak points, a blow takes 1.5×, one broken cancels the maul and
stuns it, none broken: shut at the strike; Groundbreaker interrupts and stuns it; below 30 % the burrow warned where the
Wayfarer stands, still until it flies, landing beside them and hurting them; equal hashes. `hollow/boss/phases.test.ts`: below 60 % it roars, standing and warning nothing for its roar, and calls its adds,
then mauls again; fallen below 30 % at once it roars into each phase in turn, a roar apart; fallen below 60 % in a
maul's warning it roars only after the strike and the rest; equal hashes. The Black Gate played out: journey.md#the-boss.
