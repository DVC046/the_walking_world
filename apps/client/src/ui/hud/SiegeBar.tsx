// The siege's bar (card M3.C3, docs/game/10-journey.md#the-siege, docs/systems/journey.md#the-siege): while the
// colossus stands at the fallen rocks and strikes them, a bar under the HUD's top fills with its work (the
// projection's `siege.progress`: the strikes landed and the swing toward the next), so the player sees how long to hold
// the Hollow off. Gone once it has broken through, and on a map without a siege.
import type { Projection } from '../../game/projection';
import { useT } from '../../i18n/i18n';

export function SiegeBar({ siege }: { siege: Projection['siege'] }) {
  const t = useT();
  if (!siege?.working) return null;
  const label = t('ui.hud.siege');
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native meter cannot carry the kit's track and fill
    <div
      className="ww-hud-siege"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(siege.progress * 100)}
      data-testid="hud-siege"
    >
      <span className="ww-hud-siege-label">{label}</span>
      <span className="ww-hud-siege-track">
        <span className="ww-hud-siege-fill" style={{ transform: `scaleX(${siege.progress})` }} />
      </span>
    </div>
  );
}
