// The Resonator and the boon offer (docs/systems/progression.md#the-resonator, ADR 0022). Fragments taken this map fill
// the bar (10, then 6 more each time, `@ww/shared/rules/offer`); each full bar and each shrine's `boon_offer` queue an
// offer. The `resonator` system, last in the step, opens the next one: three boons drawn by the controlled rules from
// the stream `offer:<n>`; while it stands `step` runs nothing but the input and this choice and the step count stands
// still, so no timer runs on. The choice is a frame (`choose` 0..2): the boon is held once more (a rank), `boon_chosen`.
// No boon id in code (ADR 0013).
import { drawOffer, resonatorBar } from '@ww/shared/rules/offer';
import type { Boon } from '@ww/shared/schemas';
import type { InputFrame } from '../input';
import { fragmentsTaken } from '../pickups/state';
import { emit, stream, type World } from '../world';

/** The boons in the content, in id order. */
function boonList(world: World): Boon[] {
  return Object.keys(world.content.boons)
    .sort()
    .map((id) => world.content.boons[id] as Boon);
}

/** The structures standing on the colossus: those its held upgrades raise (M4.A3 builds them). */
export function standingStructures(world: World): Set<string> {
  const out = new Set<string>();
  for (const id of world.upgrades)
    for (const e of world.content.upgrades[id]?.effects ?? [])
      if (e.kind === 'structure') out.add(e.structure);
  return out;
}

/** Offers waiting to be made: the bars filled and the shrines' offers, less those made. */
export function offersWaiting(world: World): number {
  return world.resonator.filled + world.sites.boonOffers - world.resonator.made;
}

/** The `resonator` system: fills the bar from the fragments taken, then opens the next offer waiting, if any. */
export function runResonator(world: World): void {
  const r = world.resonator;
  if (world.ended || r.offer) return;
  r.filled = resonatorBar(fragmentsTaken(world.pickups)).filled;
  while (offersWaiting(world) > 0) {
    const cards = drawOffer(
      boonList(world),
      world.boons,
      standingStructures(world),
      stream(world, `offer:${r.made}`),
    );
    r.made++;
    if (cards.length === 0) continue;
    r.offer = cards;
    const w = world.wayfarer;
    emit(world, 'resonator_full', w.x, w.z, { amount: cards.length });
    return;
  }
}

/** While an offer stands: a frame's `choose` takes its card, if there is one; anything else waits. */
export function takeChoice(world: World, frame: InputFrame): void {
  const card = world.resonator.offer?.[frame.choose];
  if (!card) return;
  world.boons.push(card.boon);
  world.resonator.offer = null;
  const w = world.wayfarer;
  emit(world, 'boon_chosen', w.x, w.z, { subject: frame.choose, amount: card.rank, ref: card.boon });
}
