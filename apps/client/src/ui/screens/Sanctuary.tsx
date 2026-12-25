// The sanctuary (card M4.C2; docs/game/13-ui-ux.md#the-sanctuary, 09-progression.md#colossus-development): the colossus
// at rest from the side (the rest's scene, rendering/rest/), its zones as hotspots on the body and as a row of the same
// in the panel (the arms and the back open, the zones the data has no upgrade for locked "later in the journey"); a
// zone's upgrades with their cost against what the profile holds, what they do, and Build (the host's `buyUpgrade`,
// the shared rule's refusal shown before it is asked); a bought upgrade shows on the model at once. Opened from the
// rest between maps (back to it, or Continue to the next map; what is bought rides the journey under way) and from
// the title. A lazy chunk: it reads the data's upgrades and resources.
import { RESOURCES_BY_ID, UPGRADES, UPGRADES_BY_ID } from '@ww/game-data';
import { canBuyUpgrade, type UpgradeVerdict } from '@ww/shared/rules/upgrades';
import type { Profile, Upgrade, Zone } from '@ww/shared/schemas';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import { buyUpgrade, currentProfile } from '../../platform/host';
import type { Sky } from '../../rendering/materials/sky';
import type { Framing, Spot, Worn } from '../../rendering/rest/RestCanvas';
import { cx } from '../kit/format';
import { Icon, type IconName, isIconName, upgradeIcon, ZONE_ICONS } from '../kit/icons';
import { Button, Chip, Panel } from '../kit/kit';
import './sanctuary.css';

const RestCanvas = lazy(() => import('../../rendering/rest/RestCanvas'));

/** The zones the sanctuary shows, in its order: the GDD's arms and back, then the ones that open after the MVP. */
const ZONES: readonly Zone[] = ['arms', 'back', 'legs', 'head', 'core'];

/** Where each zone's hotspot stands on the body: the model's nodes (its sockets, its legs), the nearest one shown. */
const ANCHORS: Readonly<Record<string, readonly string[]>> = {
  arms: ['arm_l', 'arm_r'],
  back: ['back_1', 'back_2'],
  legs: ['leg_l', 'leg_r'],
  head: ['crown'],
  core: ['chest'],
};

/** The colossus higher and smaller than at the rest: the panel is taller, and the body stays in view above it. */
const FRAMING: Framing = {
  column: { x: 0, y: -0.31, width: 1, height: 0.32 },
  wide: { x: 0, y: -0.2, width: 0.75, height: 0.42 },
  docked: { x: 0.22, y: 0, width: 0.52, height: 0.75 },
  sideways: { x: 0.25, y: 0, width: 0.48, height: 0.85 },
};

/** The kit's icon for a resource: its own (ashstone), its kind's (a relic), else gathering's. */
function resourceIcon(id: string): IconName {
  if (isIconName(id)) return id;
  return RESOURCES_BY_ID[id]?.kind === 'relic' ? 'relic' : 'gather';
}

const have = (materials: Profile['materials'], id: string) =>
  Object.hasOwn(materials, id) ? (materials[id] ?? 0) : 0;

/** What the profile's upgrades put on the body. */
function wornBy(upgrades: readonly string[]): Worn[] {
  return upgrades.flatMap((id) => {
    const shows = Object.hasOwn(UPGRADES_BY_ID, id) ? UPGRADES_BY_ID[id]?.shows : undefined;
    return shows ? [{ asset: shows.asset, sockets: shows.sockets }] : [];
  });
}

/** Why an upgrade cannot be built, in words; null when it can. */
function refusal(t: ReturnType<typeof useT>, verdict: UpgradeVerdict): string | null {
  if (verdict.ok) return null;
  switch (verdict.reason) {
    case 'owned':
      return t('ui.sanctuary.owned');
    case 'rank': {
      const before = UPGRADES_BY_ID[verdict.needs];
      return t('ui.sanctuary.needs', { upgrade: before ? t(before.name) : verdict.needs });
    }
    case 'relic': {
      const relic = Object.keys(verdict.missing).find((id) => RESOURCES_BY_ID[id]?.kind === 'relic');
      const name = relic ? RESOURCES_BY_ID[relic]?.name : undefined;
      return t('ui.sanctuary.relic', { relic: name ? t(name) : (relic ?? '') });
    }
    case 'materials':
      return t('ui.sanctuary.short');
  }
}

function UpgradeRow({
  upgrade,
  profile,
  busy,
  onBuy,
}: {
  upgrade: Upgrade;
  profile: Profile;
  busy: boolean;
  onBuy(upgrade: Upgrade): void;
}) {
  const t = useT();
  const verdict = canBuyUpgrade(upgrade, profile.upgrades, profile.materials, RESOURCES_BY_ID);
  const owned = !verdict.ok && verdict.reason === 'owned';
  const why = refusal(t, verdict);
  const name = t(upgrade.name);
  return (
    <li className="ww-upgrade" data-testid={`upgrade-${upgrade.id}`} data-owned={owned || undefined}>
      <div className="ww-upgrade-head">
        <Icon name={upgradeIcon(upgrade)} />
        <strong className="ww-upgrade-name">{name}</strong>
      </div>
      <p className="ww-upgrade-hint">{t(upgrade.hint)}</p>
      {owned ? null : (
        <div className="ww-row ww-upgrade-cost">
          {Object.entries(upgrade.cost).map(([id, need]) => {
            const n = have(profile.materials, id);
            const res = RESOURCES_BY_ID[id];
            return (
              <Chip
                key={id}
                icon={resourceIcon(id)}
                value={n}
                target={need}
                label={t('ui.sanctuary.cost_of', { resource: res ? t(res.name) : id, have: n, need })}
              />
            );
          })}
        </div>
      )}
      {why ? (
        <p className={cx('ww-upgrade-why', owned && 'ww-upgrade-why--owned')}>{why}</p>
      ) : (
        <Button
          variant="primary"
          icon={upgradeIcon(upgrade)}
          data-testid={`buy-${upgrade.id}`}
          aria-label={t('ui.sanctuary.buy_named', { upgrade: name })}
          disabled={busy}
          onClick={() => onBuy(upgrade)}
        >
          {t('ui.sanctuary.buy')}
        </Button>
      )}
    </li>
  );
}

export default function Sanctuary() {
  const t = useT();
  const rest = useFlow((s) => s.rest);
  const go = useFlow((s) => s.go);
  const carryOn = useFlow((s) => s.carryOn);
  const carryUpgrade = useFlow((s) => s.carryUpgrade);
  const [profile, setProfile] = useState<Profile>(currentProfile);
  const open = useMemo(() => new Set(UPGRADES.map((u) => u.zone)), []);
  const [zone, setZone] = useState<Zone>(() => ZONES.find((z) => open.has(z)) ?? 'arms');
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [worn, setWorn] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const wear = useMemo(() => wornBy(profile.upgrades), [profile.upgrades]);
  const back = useCallback(() => go(rest ? 'rest' : 'title'), [go, rest]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]);

  const buy = async (upgrade: Upgrade) => {
    setBusy(true);
    try {
      const answer = await buyUpgrade(upgrade.id);
      if (answer.ok) {
        setProfile(answer.profile);
        // The journey under way at the rest carries it to the next map (the host's save carries it too).
        carryUpgrade(upgrade.id);
        setSaid(t('ui.sanctuary.bought', { upgrade: t(upgrade.name) }));
      } else {
        setSaid(t('ui.sanctuary.failed'));
      }
    } catch {
      setSaid(t('ui.sanctuary.failed'));
    } finally {
      setBusy(false);
    }
  };

  const zoneLabel = (z: Zone) =>
    open.has(z) ? t(`zone.${z}`) : t('ui.sanctuary.locked_zone', { zone: t(`zone.${z}`) });
  const held = Object.entries(profile.materials).filter(([, n]) => n > 0);
  const upgrades = UPGRADES.filter((u) => u.zone === zone).sort((a, b) => a.rank - b.rank);

  return (
    <section className="ww-sanctuary" data-testid="sanctuary" data-zone={zone}>
      <div className="ww-sanctuary-stage" data-testid="sanctuary-stage" data-worn={worn.join(' ')}>
        <Suspense fallback={null}>
          <RestCanvas
            sky={rest?.sky as Sky | undefined}
            framing={FRAMING}
            wear={wear}
            onWorn={setWorn}
            anchors={ANCHORS}
            onSpots={setSpots}
          />
        </Suspense>
        {ZONES.map((z) => {
          const spot = spots[z];
          if (!spot) return null;
          return (
            <button
              key={z}
              type="button"
              className="ww-spot"
              data-testid={`spot-${z}`}
              data-locked={open.has(z) ? undefined : ''}
              aria-pressed={zone === z}
              aria-label={zoneLabel(z)}
              style={{ left: spot.x, top: spot.y }}
              onClick={() => setZone(z)}
            >
              <Icon name={ZONE_ICONS[z]} size={20} />
            </button>
          );
        })}
      </div>
      <div className="ww-sanctuary-scroll">
        <Panel className="ww-sanctuary-panel">
          <div className="ww-sanctuary-top">
            <h2>{t('ui.sanctuary.heading')}</h2>
            <div className="ww-row" data-testid="sanctuary-materials">
              {held.length ? (
                held.map(([id, n]) => {
                  const res = RESOURCES_BY_ID[id];
                  return (
                    <Chip
                      key={id}
                      icon={resourceIcon(id)}
                      value={n}
                      label={`${res ? t(res.name) : id}: ${n}`}
                    />
                  );
                })
              ) : (
                <span className="ww-note">{t('ui.sanctuary.none')}</span>
              )}
            </div>
          </div>
          <p className="ww-sanctuary-line">{t('ui.sanctuary.line')}</p>
          <fieldset className="ww-zones">
            <legend className="ww-zones-legend">{t('ui.sanctuary.zones')}</legend>
            {ZONES.map((z) => (
              <button
                key={z}
                type="button"
                className="ww-zone"
                data-testid={`zone-${z}`}
                data-locked={open.has(z) ? undefined : ''}
                aria-pressed={zone === z}
                aria-label={zoneLabel(z)}
                onClick={() => setZone(z)}
              >
                <Icon name={ZONE_ICONS[z]} size={20} />
                <span>{t(`zone.${z}`)}</span>
              </button>
            ))}
          </fieldset>
          {open.has(zone) ? (
            <ul className="ww-upgrades" data-testid="upgrades">
              {upgrades.map((u) => (
                <UpgradeRow key={u.id} upgrade={u} profile={profile} busy={busy} onBuy={buy} />
              ))}
            </ul>
          ) : (
            <p className="ww-sanctuary-locked" data-testid="zone-locked">
              <strong>{t('ui.sanctuary.locked')}</strong> {t('ui.sanctuary.locked_line')}
            </p>
          )}
          <p className="ww-sanctuary-said" role="status" data-testid="sanctuary-said">
            {said}
          </p>
          <div className="ww-result-actions">
            {rest ? (
              <Button variant="primary" icon="play" wide data-testid="sanctuary-continue" onClick={carryOn}>
                {t('ui.rest.continue')}
              </Button>
            ) : null}
            <Button
              variant={rest ? 'quiet' : 'secondary'}
              icon="back"
              wide
              data-testid="sanctuary-back"
              onClick={back}
            >
              {t(rest ? 'ui.sanctuary.back_rest' : 'ui.sanctuary.back')}
            </Button>
          </div>
        </Panel>
      </div>
    </section>
  );
}
