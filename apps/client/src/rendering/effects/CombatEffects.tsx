// The combat's effects on the game canvas (card M1.C1, docs/systems/client.md#combat-on-screen): the warnings on the
// ground, the blade's arcs, the ash and wisps of the fallen, and the hurt edge's driver. Each reads the feed (the
// session) each frame after the session's clock has run.
import type { CombatFeed } from './feed';
import { type EdgeHold, HurtFlash } from './HurtEdge';
import { Particles } from './Particles';
import { Telegraphs } from './Telegraphs';
import { Trails } from './Trails';

export function CombatEffects({ feed, edge }: { feed: CombatFeed; edge: EdgeHold }) {
  return (
    <>
      <Telegraphs feed={feed} />
      <Trails feed={feed} />
      <Particles feed={feed} />
      <HurtFlash feed={feed} hold={edge} />
    </>
  );
}
