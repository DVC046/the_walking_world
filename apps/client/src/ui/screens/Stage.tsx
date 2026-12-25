// The material showcase (development: `/?stage`, `&frame=wake|explore|boss`, `&perf`): the game canvas with
// a field of boxes in every material slot round a 14 m block, the camera following a stand-in Wayfarer.
// The buttons switch the frame and start a colossus moment. Card M0.C1's proof; e2e `stage`.

import { lazy, Suspense, useMemo, useState } from 'react';
import { useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import { FRAMES, type Frame } from '../../rendering/camera/framing';
import { CameraRig } from '../../rendering/camera/rig';
import { reducedMotion } from '../../settings/settings';
import { Button, IconButton } from '../kit/kit';

const Showcase = lazy(() => import('../../rendering/materials/Showcase'));

function initialFrame(search: string): Frame {
  const asked = new URLSearchParams(search).get('frame');
  return asked && asked in FRAMES ? (asked as Frame) : 'wake';
}

export default function Stage() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const [frame, setFrame] = useState<Frame>(() => initialFrame(location.search));
  const rig = useMemo(() => new CameraRig({ reducedMotion: reducedMotion() }), []);
  return (
    <section className="ww-stage" data-frame={frame}>
      <Suspense fallback={null}>
        <Showcase frame={frame} rig={rig} />
      </Suspense>
      <header className="ww-stage-bar">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <div className="ww-row">
          {(Object.keys(FRAMES) as Frame[]).map((f) => (
            <Button
              key={f}
              variant={f === frame ? 'primary' : 'quiet'}
              data-testid={`frame-${f}`}
              onClick={() => setFrame(f)}
            >
              {t(`ui.stage.frame.${f}`)}
            </Button>
          ))}
          <Button
            variant="quiet"
            data-testid="moment"
            onClick={() => rig.startMoment({ x: 0, z: 0 }, { wayfarer: { x: 0, z: 0 }, frame })}
          >
            {t('ui.stage.moment')}
          </Button>
        </div>
      </header>
    </section>
  );
}
