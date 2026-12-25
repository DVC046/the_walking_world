# 02 · The story

The story must feel epic and never get in the way of a phone session: no long conversations or cinematics.
It is told through **environmental storytelling**, **memories** found at shrines, short moments of the colossus,
and a few major beats. The main journey is understandable even when every optional memory is skipped.

## How it is told

- **Memories** (`memories/*.json`): a picture and two to six short lines, shown when a shrine is woken. The
  colossus reacts (its core flares, it slows for a moment). A memory is kept in the Archive.
- **The colossus's moments:** it slows when the Wayfarer explores, reacts to a memory, shields the Wayfarer when
  they are down, changes its route after a discovery, shows recognition at a familiar structure.
- **Major beats** are short scripted sequences (under 20 seconds, skippable): the awakening, the gate opening,
  later the chapter ends.
- **Lines on screen** (an encounter phase's `message`): one sentence, never a dialogue box.

## Chapters

| Chapter | Region | What the player learns |
| ------- | ------ | ---------------------- |
| **1 · The Awakening** (MVP) | The Ashen Marches | The colossus wakes when the Wayfarer approaches the structure in its body, and starts walking without a word. The first Hollow come, drawn by its energy. At the end, the **Black Gate**: the colossus opens it in answer to the Resonator, unasked: it recognises something in the Wayfarer |
| 2 · The Forgotten Kingdom | Ruined cities | The builders built cities round the Pilgrims; the colossus carried settlements, gardens and communities. Memories show the colossus beside people who look like the Wayfarer |
| 3 · The Living Forest | The Verdant Remains | Its footsteps wake dormant roots. The Hollow does not only destroy: it absorbs memories and makes new life; not everything it touched is evil |
| 4 · The Sleeping Sea | The Drowned Expanse | The Pilgrims were not made to destroy the Hollow but to carry something away from it. The First Root was not destroyed: it was sealed |
| 5 · The Hollow Crown | The Hollow Crown | The colossus hesitates. The builders made a system to preserve every living memory; it could no longer tell preserving life from preventing change. The Hollow is the result |

## The twists

- **The last seed.** The colossus is not going to the First Root to destroy it: it carries the **last living seed
  of the Worldroots** in its core. Only there can it be planted. The Hollow hunts it because it can sense that
  seed: every step toward the destination brings stronger enemies.
- **The Wayfarer.** The Resonator holds a preserved memory of one of the original Pilgrim keepers, and has been
  guiding the Wayfarer, using their actions to rebuild that memory. Did the Wayfarer choose this journey?
- **Three endings**, earned through exploration and discoveries, not picked from a menu: **The Renewal** (plant
  the seed; the world heals, the colossus stays at the First Root), **The Great Release** (free the seed from the
  old system; life evolves without the network), **The Living Passage** (the colossus spreads the seed across
  regions and its journey goes on).

## The mystery is the design

The colossus is not understood at the start. Players believe they protect an ancient guardian, then wonder
whether it protects them, follows an old command or has its own intention. Every system can feed that: a memory
that changes how its core glows, a route that bends after a discovery, an upgrade that wakes a memory.

## Memories

Short, concrete, visual; present tense; no names the player has not met. The MVP's memory:

**The Keeper's Hands** (chapter 1, the forgotten shrine): a city on the back of a giant, gardens on its shoulders.
A keeper stands at its brow and lifts a Resonator like yours. The colossus kneels, and the keeper lays a hand on its
stone. You know the keeper's face. You have never seen it before.

## The awakening (MVP)

The first launch opens on the ash valley. The colossus lies like a hill. The Wayfarer walks up (the first input:
move), the Resonator glows near the structure in its flank (the first interact), the core lights, the colossus
rises (about 12 seconds, skippable) and starts walking: the first map begins. Later journeys start with it already
walking. Built in M4.C4 as a scene (docs/systems/story.md); the first move is taught by the lessons (M5.A1).
