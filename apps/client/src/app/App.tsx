// The shell: one window, laid out by its screen class (docs/adr/0008-layouts-by-screen-class.md).
// Screens are presentational; which one shows is the flow store's.
import { lazy, Suspense, useEffect } from 'react';
import { I18nProvider } from '../i18n/i18n';
import { Awakening } from '../ui/screens/Awakening';
import { Ending } from '../ui/screens/Ending';
import { Rest } from '../ui/screens/Rest';
import { Result } from '../ui/screens/Result';
import { Settings } from '../ui/screens/Settings';
import { Title } from '../ui/screens/Title';
import { useFlow } from './flow';
import { useScreen, watchScreen } from './screen-class';

// Development only: Vite drops the import from production builds.
const Gallery = import.meta.env.DEV ? lazy(() => import('../ui/screens/Gallery')) : null;
const Stage = import.meta.env.DEV ? lazy(() => import('../ui/screens/Stage')) : null;
const InputPad = import.meta.env.DEV ? lazy(() => import('../input/InputPad')) : null;
// The game: three.js and the session in their own chunk.
const Play = lazy(() => import('../game/Play'));
// The sanctuary: the data's upgrades and the rest's scene in their own chunk.
const Sanctuary = lazy(() => import('../ui/screens/Sanctuary'));
// The journey hub: the data's journeys in their own chunk.
const Journeys = lazy(() => import('../ui/screens/Journeys'));
// The Living Archive: the data's entries in their own chunk.
const Archive = lazy(() => import('../ui/screens/Archive'));
// A memory a map woke (card M4.C5): it reads the data, in its own chunk.
const Memory = lazy(() => import('../ui/screens/Memory'));

export function App() {
  const screen = useFlow((s) => s.screen);
  const { cls, layout } = useScreen();
  useEffect(watchScreen, []);
  return (
    <I18nProvider>
      <main className="ww-app" data-screen={screen} data-class={cls} data-layout={layout}>
        {screen === 'title' ? <Title /> : null}
        {screen === 'journeys' ? (
          <Suspense fallback={null}>
            <Journeys />
          </Suspense>
        ) : null}
        {screen === 'awakening' ? <Awakening /> : null}
        {screen === 'settings' ? <Settings /> : null}
        {screen === 'rest' ? <Rest /> : null}
        {screen === 'ending' ? <Ending /> : null}
        {screen === 'result' ? <Result /> : null}
        {screen === 'sanctuary' ? (
          <Suspense fallback={null}>
            <Sanctuary />
          </Suspense>
        ) : null}
        {screen === 'memory' ? (
          <Suspense fallback={null}>
            <Memory />
          </Suspense>
        ) : null}
        {screen === 'archive' ? (
          <Suspense fallback={null}>
            <Archive />
          </Suspense>
        ) : null}
        {screen === 'gallery' && Gallery ? (
          <Suspense fallback={null}>
            <Gallery />
          </Suspense>
        ) : null}
        {screen === 'stage' && Stage ? (
          <Suspense fallback={null}>
            <Stage />
          </Suspense>
        ) : null}
        {screen === 'input' && InputPad ? (
          <Suspense fallback={null}>
            <InputPad />
          </Suspense>
        ) : null}
        {screen === 'play' ? (
          <Suspense fallback={null}>
            <Play />
          </Suspense>
        ) : null}
      </main>
    </I18nProvider>
  );
}
