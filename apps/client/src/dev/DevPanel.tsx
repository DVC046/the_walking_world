// The dev panel (card M1.D2, docs/systems/testing.md#the-dev-panel): development builds only (the play screen loads
// it lazily behind `import.meta.env.DEV`, so a production build holds none of it). God mode, a group of any of the
// map's Hollow, a jump to any phase of its encounter, the core energy full or empty, a fall (card M1.C4), the
// Resonator full (M4.C1), the shapes drawn. Every cheat goes through `Cheats` (cheats.ts): it takes effect before the
// next step and is recorded, so the run still replays.
import { useState } from 'react';
import type { Session } from '../game/session';
import { useT } from '../i18n/i18n';
import { Button, Panel, Toggle } from '../ui/kit/kit';
import { SPAWN_COUNT } from './cheats';

/** The `away` cheat's distances (m): into the far band and beyond the lost one (the Last Pilgrim's Wake, 45 and 70 m). */
const AWAY = [50, 75] as const;

import { cheatsOf } from './live';
import './dev.css';

export default function DevPanel({ session }: { session: Session }) {
  const t = useT();
  const cheats = cheatsOf(session);
  const [open, setOpen] = useState(false);
  const [god, setGod] = useState(false);
  const [shapes, setShapes] = useState(false);
  if (!cheats) return null;
  const kinds = session.world.hollow.table.defs;
  const phases = session.world.encounter.def?.phases ?? [];
  const sites = session.world.sites.list;
  return (
    // `data-input-control`: a press here is the panel's, never the stick's or the aim's (input/dom.ts).
    <div className="ww-dev" data-testid="dev-panel" data-input-control data-open={open ? '' : undefined}>
      <Button
        variant="secondary"
        icon="settings"
        className="ww-dev-open"
        data-testid="dev-open"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t('ui.dev.open')}
      </Button>
      {open ? (
        <Panel className="ww-dev-body">
          <Toggle
            label={t('ui.dev.god')}
            checked={god}
            onChange={(on) => {
              setGod(on);
              cheats.ask({ kind: 'god', on });
            }}
          />
          <Toggle
            label={t('ui.dev.shapes')}
            checked={shapes}
            onChange={(on) => {
              setShapes(on);
              cheats.shapes = on;
            }}
          />
          <Button data-testid="dev-energy" onClick={() => cheats.ask({ kind: 'energy' })}>
            {t('ui.dev.energy')}
          </Button>
          <div className="ww-dev-row">
            <Button data-testid="dev-drain" onClick={() => cheats.ask({ kind: 'drain' })}>
              {t('ui.dev.drain')}
            </Button>
            <Button data-testid="dev-fall" onClick={() => cheats.ask({ kind: 'fall' })}>
              {t('ui.dev.fall')}
            </Button>
            <Button data-testid="dev-low" onClick={() => cheats.ask({ kind: 'low' })}>
              {t('ui.dev.low')}
            </Button>
          </div>
          <Button data-testid="dev-arrive" onClick={() => cheats.ask({ kind: 'arrive' })}>
            {t('ui.dev.arrive')}
          </Button>
          <Button data-testid="dev-slay" onClick={() => cheats.ask({ kind: 'slay' })}>
            {t('ui.dev.slay')}
          </Button>
          <Button data-testid="dev-resonate" onClick={() => cheats.ask({ kind: 'resonate' })}>
            {t('ui.dev.resonate')}
          </Button>
          <p className="ww-dev-label">{t('ui.dev.away')}</p>
          <div className="ww-dev-row">
            {AWAY.map((metres) => (
              <Button
                key={metres}
                data-testid={`dev-away-${metres}`}
                onClick={() => cheats.ask({ kind: 'away', metres })}
              >
                {t('ui.hud.metres', { metres })}
              </Button>
            ))}
          </div>
          {sites.length > 0 ? <p className="ww-dev-label">{t('ui.dev.visit')}</p> : null}
          <div className="ww-dev-row">
            {sites.map((s, site) => (
              <Button
                key={s.site.index}
                data-testid={`dev-visit-${s.def.id}`}
                onClick={() => cheats.ask({ kind: 'visit', site })}
              >
                {t(s.def.name)}
              </Button>
            ))}
          </div>
          <p className="ww-dev-label">{t('ui.dev.spawn')}</p>
          <div className="ww-dev-row">
            {kinds.map((def, enemy) => (
              <Button
                key={def.id}
                data-testid={`dev-spawn-${def.id}`}
                onClick={() => cheats.ask({ kind: 'spawn', enemy, count: SPAWN_COUNT })}
              >
                {t(def.name)}
              </Button>
            ))}
          </div>
          <p className="ww-dev-label">{t('ui.dev.phase')}</p>
          <div className="ww-dev-row">
            {phases.map((_, phase) => (
              <Button
                // biome-ignore lint/suspicious/noArrayIndexKey: the phases are the encounter's, fixed in their order
                key={phase}
                data-testid={`dev-phase-${phase}`}
                onClick={() => cheats.ask({ kind: 'phase', phase })}
              >
                {t('ui.dev.phase_n', { n: phase + 1 })}
              </Button>
            ))}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
