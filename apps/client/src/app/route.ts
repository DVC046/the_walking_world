// The address bar follows the website and the game (docs/systems/site.md#the-route): the site is `/`, the
// game `/play/`. Play on the site pushes `/play/`; the browser's Back from the game's front screens returns to
// the site, and Forward to the game. A map under way is never left by Back: the address goes back to the game's.
import { GAME_PATH, isSitePath, type Screen, useFlow } from './flow';

/** Screens Back may leave for the site: the game's front, never a map, a story beat or a development sheet. */
const FRONT: ReadonlySet<Screen> = new Set([
  'title',
  'journeys',
  'settings',
  'result',
  'sanctuary',
  'archive',
]);

/** The address of the game, keeping the page's query (`?lang`, `?gl` …). */
const gameAddress = () => `${GAME_PATH}${location.search}`;

/** From the site into the game: its title, under `/play/`. */
export function enterGame(): void {
  if (!location.pathname.startsWith(GAME_PATH)) history.pushState({ ww: 'game' }, '', gameAddress());
  useFlow.getState().go('title');
}

/** Follows the browser's Back and Forward between the site and the game. Returns the unsubscribe. */
export function watchRoute(): () => void {
  const follow = () => {
    const { screen, go } = useFlow.getState();
    const site = isSitePath({ path: location.pathname, app: false });
    if (site && screen !== 'site' && !FRONT.has(screen)) history.pushState({ ww: 'game' }, '', gameAddress());
    else if (site && FRONT.has(screen)) go('site');
    else if (!site && screen === 'site') go('title');
  };
  window.addEventListener('popstate', follow);
  return () => window.removeEventListener('popstate', follow);
}
