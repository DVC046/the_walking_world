# 04 · The colossus

The Last Pilgrim (`colossi/last_pilgrim.json`). It must never feel like a vehicle in the background: its steps touch
the ground, its presence changes the Hollow's behaviour, its body is a place to fight from and for, its abilities shape
the battlefield, and its condition matters. It is powerful but cannot solve every problem: **the player protects the
giant, and the giant protects the player.**

## Body and scale

About 14 m tall at the shrine, 12 m long, 7 m wide (fist to fist), walking on four limbs: long front **arms** on their knuckles, shorter
hind **legs**. Feet in the body's frame (x right, z front): hind left (−2.2, −3), fore left (−2.4, 3), hind right (2.2,
−3), fore right (2.4, 3), radius 1–1.1 m each. Only the feet collide (ADR 0014); the body passes over everything.

## Statistics

| Attribute | MVP | Purpose and what shows |
| --------- | --- | ---------------------- |
| Vitality | 3,000 | Its life. At 0 it falls to its knees and the journey ends. Cracks spread, the core dims |
| Core energy | 100, +1.5/s | Pays for supports (Groundbreaker 25, Pulse 30, sweep 10) and for lifting a fallen Wayfarer (40). The core's brightness |
| Armour | 20 % | Taken from every hit |
| Stability | 300 | Breakers' blows wear it; at 0 it **staggers** for 3 s (stops, no supports), then refills. Its posture |
| Resonance | (after the MVP) | Opens ancient structures and reveals routes |
| Recovery | 4 vitality/s | While nothing has hurt it for 5 s |

## Walking

It follows the map's **route** (ADR 0016) at **1.2 m/s**, turning at 12°/s (its bends rounded), with a lateral gait of four footfalls per stride
(a stride is two steps of 2.4 m: a footfall every 1.2 m, a second). Each foot plants for most of the cycle; a **footfall** lands when it touches down: 25 damage and 2 m of
knockback to the Hollow within 2.2 m, dust, a soft shake, a deep sound. The Wayfarer is never hurt by it, only pushed.

- Beyond **45 m** from the Wayfarer it slows to half speed; it never stops in the open.
- At the map's end (a safe transition) and at a gate, it **waits** for the Wayfarer to come within the Wake.
- Where the route says (a siege's obstacle), it stops and works: the encounter decides when it moves on.
- Broken legs slow it to 60 %; a stagger stops it.

## Zones

The Hollow attack a **zone** (`targets.zone` of an enemy). Damage to a zone also takes the same from vitality, after armour.

| Zone | Integrity | Broken (0) until mended | Upgrades (MVP) |
| ---- | --------- | ----------------------- | -------------- |
| Legs | 500 | Walks at 60 % | — (after the MVP: terrain resistance, faster travel) |
| Arms | 400 | No Groundbreaker | Stone Knuckles, Quake Fists |
| Back | 350 | Structures stop | Crystal Turret, Twin Turrets |
| Core | = vitality | The journey ends | — (after the MVP: ultimate abilities) |
| Head, chest | — | — | After the MVP: detection, hidden paths; energy capacity |

A zone mends 2 integrity per second out of combat and fully at a safe transition. The HUD shows each zone's pip; the
model shows damage on the zone's nodes (tint, cracks, dimmed channels).

## Supports

The colossus fights by itself and when asked (`supports/*.json`). Every blow winds up on the ground first (`windup`
≥ 30 steps), so it is read like any big attack and never hurts the Wayfarer.

| Support | Trigger | Energy · cooldown | What it does |
| ------- | ------- | ----------------- | ------------ |
| **Groundbreaker** | Guardian's Mark | 25 · the mark's | A fist on the marked place: radius 4 m, 120 damage, knockback 3 m, stun 1 s; **interrupts a breaker's blow** |
| **Resonance Pulse** | The Wayfarer inside the Wake below 40 % health | 30 · 20 s | A wave of 12 m from the core: heals the Wayfarer 30, burns the Hollow 40 and shoves them 2 m; a fallen Wayfarer's lift is its wave |
| **Defensive Sweep** | Three or more Hollow attacking its legs | 10 · 8 s | An arm sweeps 9 × 3 m along the side with the most attackers: 60 damage, knockback 4 m |
| Footfall | Every step | — | 25 damage, knockback 2 m, radius 2.2 m at the landing foot |

Automatic: footfalls, the sweep, the pulse, turrets. Directed: Groundbreaker through the mark. After the MVP: **Ancient
Gaze** (marks dangerous Hollow for the Wayfarer's attacks) and **Stonewake** (raises barriers), and a choice of which
supports to equip.

## Structures

Built on the back's sockets (`structures/*.json`, through upgrades). The MVP has the **Crystal Turret**: fires at the
nearest Hollow attacking the colossus within 16 m of it (else the nearest within 16 m) every 75 steps, a shot
at 24 m/s, 12 damage; a broken back silences it. Two sockets. After the MVP: Root Launcher
(barriers), Pulse Beacon, Ember Spire, Guardian Totem, Resonance Lens.

## The sanctuary

The shrine on its back is the travelling base. Between maps the game shows the colossus at rest there: the place to
spend materials on upgrades (09-progression.md), read memories and see what it has become. After the MVP it grows
rooms: workshop, memory archive, resonance chamber, a home for rare creatures.

## Personality in rules

- It slows when the Wayfarer explores far; it waits at transitions.
- When the Wayfarer falls near it, it lifts them onto its back (03-wayfarer.md#falling).
- At a memory its core flares and it pauses a step.
- Its breath quickens when vitality is low; its eyes brighten when the Wayfarer returns from far.
