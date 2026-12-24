# 16 · Design guidance

How to decide when a card leaves room, and what we measure.

## Rules of thumb

- **The giant first:** a new feature should make the colossus matter more (a reason to mark, to defend a zone, to
  return to the Wake). If it would play the same without the colossus, it is probably wrong.
- **The Wayfarer decides:** the colossus amplifies; it does not win fights on its own. Supports trigger on the
  Wayfarer's mark or need, never on a timer alone.
- **Leaving is a choice with a price, never a trap:** the best rewards lie outside the Wake, every danger outside it is
  visible, coming back is always possible (recall).
- **Readable before rich:** one more effect on screen must not hide a warning on a 360-wide phone.
- **Pressure, then recovery:** after every wave a quiet moment; a map is never one long fight.
- **Small numbers:** health, damage and costs a player can reason about (12, 30, 120), not 1,537.
- **Content is data:** a new Hollow, boon or site is JSON with a Compendium entry and locale keys, and existing
  primitives (ADR 0013); a new primitive is a schema change and a card.
- **Fair by construction** (07-fairness.md) beats balance after the fact.

## What we measure

Scripted players (M1.D1) and opt-in metrics (M5.D3, local until a server exists) answer:

| Question | Signal | Target (MVP) |
| -------- | ------ | ------------ |
| Is fighting beside the giant fun? | The director's verdict at M1.G1; marks per minute | ≥ 3 marks a minute in a fight |
| Do players leave the Wake? | Share of time outside; sites found per map | 20–40 %; ≥ 1 site per map |
| Do they get lost? | Recalls; time beyond 45 m | Recall used, rarely needed; < 10 % beyond 45 m |
| Is it fair? | Hits without a seen warning | 0 (fairness tests) |
| Is the pace right? | Map length; quiet share | 3–5 min a map; ≥ 25 % quiet |
| Is the colossus a character? | Upgrades bought; supports that fired | ≥ 1 upgrade per expedition; every support seen |
| Do they come back? | Second-day return in the playtests | Asked at M5.G1 |
| Does it run? | Frame time on a mid phone | 60 fps, 33 ms worst at the boss |

## Balance knobs

Every number lives in data (`packages/game-data/data`); the balance card (M5.A2) moves them with scripted players
measuring clear time, damage taken and the colossus's lowest vitality per map.
