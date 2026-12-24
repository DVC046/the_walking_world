// `?perf`: the game canvas's numbers over it, four times a second (the canvas never re-renders React).
import { useEffect, useState } from 'react';
import { useT } from '../../i18n/i18n';
import { DRAW_CALL_BUDGET, type PerfStats, perfStats } from './stats';

export function PerfOverlay() {
  const t = useT();
  const [stats, setStats] = useState<PerfStats>(perfStats);
  useEffect(() => {
    const id = setInterval(() => setStats(perfStats()), 250);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="ww-perf" data-testid="perf" data-over={stats.drawCalls > DRAW_CALL_BUDGET}>
      {t('ui.perf.line', {
        fps: stats.frameMs > 0 ? Math.round(1000 / stats.frameMs) : 0,
        ms: stats.frameMs.toFixed(1),
        worst: stats.worstMs.toFixed(1),
        draws: stats.drawCalls,
        budget: DRAW_CALL_BUDGET,
        triangles: Math.round(stats.triangles / 1000),
        ratio: stats.pixelRatio.toFixed(2),
      })}
    </p>
  );
}
