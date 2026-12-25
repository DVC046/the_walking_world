# The boss

`hollow/boss/` (M3.A4a; the Ashen Maw, docs/game/08-enemies.md#the-ashen-maw), in the Hollow's
step (hollow.md#the-step). A body of rank `boss` keeps a row beside the table
(`world.hollow.boss`, made again when a new body takes the slot): its **phase** (−1: its own attacks, else an index into
its `phases`), a **clock per attack kind** (`ready`) and its **weak points**. Its aim is the table's (the Maw: aggro 0,
so the colossus's legs, the nearest foot, whatever the Wayfarer does).

- **`runBosses`**, before any body steers: what it lost since the last step wears its open weak points (below); then,
  when no attack of its own runs, it moves into the deepest phase its health has fallen below (never back). The roar
  between phases and the adds: M3.A4b.
- **Its attacks** (`chooseBossAttack`), when nothing of its own runs: the first of its phase's list (the data's order)
  whose clock has come and whose target is in reach. The **maul** when on the colossus and its edge is within
  `MAUL_START` (1 m) of the foot's (a circle of `MAUL_RADIUS` at the foot, the data's zone and stability); the **ring**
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

Its row is hashed only for the bosses in use, so maps without one keep their hashes.

## Tests

`hollow/boss/boss.test.ts`: the maul's circle at the foot warned its 75 steps, standing, the legs struck on its last
step, again only after its clock; the stability worn; the legs kept whatever the Wayfarer does, the ring warned round it
and hurting them once; below 60 % the rear opens two weak points, a blow takes 1.5×, one broken cancels the maul and
stuns it, none broken: shut at the strike; Groundbreaker interrupts and stuns it; below 30 % the burrow warned where the
Wayfarer stands, still until it flies, landing beside them and hurting them; equal hashes.
