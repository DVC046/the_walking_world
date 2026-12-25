// The boss's bar (card M3.C2, docs/systems/boss-screen.md#the-bar, docs/game/13-ui-ux.md#the-hud): while a marked elite
// or a boss is on the field (the projection's `boss`, which follows `encounter.marked` from `elite_entered`), its name
// and its health under the HUD's top, a boss's phases marked on the track at their thresholds; the bar beats while it
// roars between phases, and while its weak points are open a pip each (whole, worn, broken) and the line that says to
// strike them. Gone once it has fallen.
import type { Projection } from '../../game/projection';
import { useT } from '../../i18n/i18n';
import './boss.css';

export function BossBar({ boss }: { boss: Projection['boss'] }) {
  const t = useT();
  if (!boss) return null;
  const name = t(boss.name);
  const share = boss.maxHealth > 0 ? Math.min(1, boss.health / boss.maxHealth) : 0;
  const open = boss.weak.length > 0;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native meter cannot carry the kit's track, its marks and fill
    <div
      className="ww-hud-boss"
      role="meter"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      data-rank={boss.rank}
      data-phase={boss.phase}
      data-roaring={boss.roaring ? '' : undefined}
      data-open={open ? '' : undefined}
      data-testid="hud-boss"
    >
      <span className="ww-hud-boss-name">{name}</span>
      <span className="ww-hud-boss-track">
        <span className="ww-hud-boss-fill" style={{ transform: `scaleX(${share})` }} />
        {boss.marks.map((below, k) => (
          <span
            // The thresholds are the data's, fixed for the fight: their order is their key.
            // biome-ignore lint/suspicious/noArrayIndexKey: a phase's place in the list is what it is
            key={k}
            className="ww-hud-boss-mark"
            data-passed={boss.phase >= k ? '' : undefined}
            style={{ insetInlineStart: `${below * 100}%` }}
            data-testid="hud-boss-mark"
          />
        ))}
      </span>
      {open ? (
        <span className="ww-hud-boss-weak" role="status" data-testid="hud-boss-weak">
          {boss.weak.map((left, k) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a weak point is its index
              key={k}
              className="ww-hud-boss-pip"
              data-broken={left <= 0 ? '' : undefined}
              style={{ ['--ww-left' as string]: String(Math.max(0, left)) }}
            />
          ))}
          <span className="ww-hud-boss-weak-text">{t('ui.hud.boss_weak')}</span>
        </span>
      ) : null}
    </div>
  );
}
