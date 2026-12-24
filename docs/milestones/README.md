# Milestones and task cards

The roadmap ([docs/roadmap.md](../roadmap.md)) names the milestones; these files hold their **task
cards**. `pnpm work` reads them, together with the claims (`work/claims/`) and done records
(`work/done/`), and shows the board. **Status is never written here**: it is derived from those
records, so parallel users never edit the same line (docs/project/collaboration.md).

## A card

```markdown
### M1.A1 · Health, damage and the warning rule
- lane: A · size: M · needs: M0.A3
- touches: packages/game-core/src/damage.ts, packages/game-core/src/attack/**
- read: docs/game/03-wayfarer.md#numbers · docs/game/07-fairness.md#the-floors
- do: What to build, in two to five lines (continuation lines are indented by two spaces).
  Details belong in the docs it links.
- done when: The observable proof (tests, a screenshot, a measured number).
```

- A milestone file starts `# M<n> · <name> (mvp)` or `(full)`: which side of the MVP boundary.
- **id** `M<milestone>.<lane><n>[a-z]` — the lane letter is part of the id; `G` cards are gates
  (and the planning cards of later milestones).
- **lane** A rules and simulation · B world and art · C client and feel · D platform · G gate
  (briefs: docs/lanes/). A lane is a preference, not a wall: anyone may take any free card.
- **size** sets the session budget ([context-budgets.md](../project/context-budgets.md)):
  **S** ≈ 60k tokens · **M** ≈ 150k · **L** ≈ 250k. Bigger than L: split it before claiming.
- **needs** cards that must be done first (`—` for none). A card is **free** when its needs are done
  and nobody holds a claim on it. Needs may point into earlier milestones, never later ones.
- **hold** (optional, after needs: `· hold: why`) the director put the card off: the board shows it
  `‖`, never offers it, and `claim` refuses it. A card that needs a held card is held too (a test
  checks). Delete the field to resume it.
- **touches** the paths the card owns (globs). `pnpm work show` warns when a claimed card overlaps.
- **read** the read set: the only docs to read before starting (anchors allowed). It bounds the
  orientation cost; `pnpm work show` prints its size in tokens. Every item must exist (a test
  checks). A systems doc that is not written yet exists as a stub naming the card that writes it.
- **do** / **done when** — the scope and the proof. A card is ≤ 1,600 bytes (a test checks).

## Editing the cards

- Adding, splitting or re-scoping cards is a planning change: do it in its own small commit
  (`docs(milestones): split M2.A5 into a/b`), pull first, push at once.
- Never renumber a card that has a claim or a done record. A split keeps the id for one half and
  adds a letter (`M2.A5a`, `M2.A5b`), or adds new numbers at the end.
- A card found to be wrong mid-work: finish what is coherent, record what is open in its done record
  (`--open "…"`), and add a follow-up card.
- When a card writes a new systems doc, later cards in the same area may add it to their read sets.

## The files

| Milestone | File | Part |
| --------- | ---- | ---- |
| M0 | [M0-foundation.md](M0-foundation.md) | mvp |
| M1 | [M1-the-guardian-and-the-giant.md](M1-the-guardian-and-the-giant.md) | mvp |
| M2 | [M2-beyond-the-wake.md](M2-beyond-the-wake.md) | mvp |
| M3 | [M3-the-journey.md](M3-the-journey.md) | mvp |
| M4 | [M4-growth.md](M4-growth.md) | mvp |
| M5 | [M5-the-mvp.md](M5-the-mvp.md) | mvp |

All cards up to the MVP are written in full. M2 to M5 still open with a planning card (`M<n>.G0`) that
corrects them with what the previous gate taught. Milestones after the MVP are an outline
([roadmap-full.md](../roadmap-full.md)) until their own planning card writes them.
