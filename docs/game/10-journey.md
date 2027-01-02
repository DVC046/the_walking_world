# 10 · The journey

How waves fit into the journey: not endless waves, but **encounters** along the colossus's way, alternating pressure
and recovery, inside sessions that fit a phone.

## Sessions

| Session | Length | What | MVP |
| ------- | ------ | ---- | --- |
| **Quick journey** | 3–5 min | One map: defend, collect, an objective, a reward, saved | Each map once reached (the causeway from the start) |
| **Expedition** | 10–20 min | Three maps with rests between: discoveries, a mini-boss, a safe stop after each map | The Ashen Marches; **The Long Way Round** (the Pale Drifts, the Cinder Wood, the Sunken Court, then the Black Gate), once the Ravine is reached |
| Deep journey | 20–30 min | A whole region, several bosses, rare finds | After the MVP |

The first launch starts the expedition with the awakening (02-story.md). A player never needs a long session to make
meaningful progress: materials and Archive entries from a quick journey count the same.

## A map's play

1. **Travelling introduction:** a quiet stretch to look and move.
2. **Enemy arrival** and the **main waves** as the colossus walks.
3. An **optional threat or discovery**: a quiet phase that invites exploring.
4. A **final push**: an elite, a breaker or a harder wave.
5. **Resolution:** the colossus reaches the map's end, a **safe transition**: rewards, the sanctuary, a save.

The colossus walks through most of it. A map ends when the colossus reaches the north edge with the Wayfarer in the Wake,
or when its objective is met (a boss defeated).

## Encounters

An encounter (`encounters/*.json`) is a list of **phases** keyed to the share of the route walked (`at`): `quiet`,
`wave`, `elite`, `boss`, `objective`. A phase's groups enter from an edge (06-maps.md#edges-and-spawns), once or
`every` n steps until the next phase, never above the encounter's `cap` alive. A phase may show one line.

| Variation | What it asks | MVP |
| --------- | ------------ | --- |
| Pursuit | Fight while the colossus walks through a dangerous way | Broken Causeway |
| Siege | The colossus is stopped (an obstacle) and surrounded; hold the Hollow off its body | Hollow Ravine, the Sunken Court |
| Boss | A breaker and its waves | The Black Gate |
| Ambush | Groups from several edges at once | The Pale Drifts |
| Exploration | A quiet map with optional discoveries and storytelling | The Cinder Wood |
| Rescue, Ritual, Hunt | Protect survivors; activate structures while defending; track an elite | After the MVP |

Every major encounter includes at least one meaningful interaction with the colossus (a mark, a zone to defend, a
support that turns the fight).

## The director

The encounter's script is fixed; the director only decides **where**: spawn spots on the named edge, at least 14 m from
the Wayfarer, off screen where possible, from `rng.fork('spawn:<phase>:<n>')`. Pressure rises across an expedition by the
maps' own scripts, not by hidden scaling. After the MVP, a director that adapts groups to the build.

## The siege

At the `obstacle` slot the route crosses fallen rocks: the colossus stops and breaks them (its arms strike every 3 s, a
bar on the HUD shows the progress, 40 s in the Ravine, 30 s in the Court), while the phase's waves try to reach its legs and back. Then it walks on.

## Between maps

The safe transition fades to the **sanctuary**: the colossus resting, the map's summary (Hollow defeated, sites found,
materials), the upgrades, the next map's name. Zones mend fully; vitality recovers 30 %; the Wayfarer heals fully; boons
stay. The journey is saved here (ADR 0025): closing the game now and coming back resumes at the next map's start.

## Ending a journey

- **Completed:** the last map's end. The results: materials, Archive entries, memories, the colossus's state.
- **Failed:** the colossus falls (vitality 0), or the Wayfarer falls with no core energy to be lifted. Materials found
  and discoveries are kept; boons and fragments are lost. The results say what happened in one sentence.
- **Left:** from the pause menu; kept as failed, without the "fallen" wording.
