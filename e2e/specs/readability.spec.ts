// The small screen and readability pass (card M5.C3): every screen, at the normal and the larger text, on every
// screen class (`pnpm e2e readability --all`): no touch target under 44 px, no two targets over each other, nothing
// wider than the window, a name on every control a screen reader reads, text of 14 px or more at 360 wide, and a focus
// ring on every control the keyboard reaches. Screenshots: `screenshots/e2e-read-<screen>[-larger].png`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

type Handle = {
  flow: { setState(s: Record<string, unknown>): void; getState(): { go(s: string): void } };
};

const RESULT = {
  outcome: 'completed',
  map: 'map.broken_causeway.name',
  seconds: 252,
  defeated: 118,
  lifted: 3,
  zonesBroken: 1,
  vitality: 640,
  maxVitality: 1000,
  zones: [
    { zone: 'legs', broken: false },
    { zone: 'arms', broken: true },
    { zone: 'back', broken: false },
  ],
};

const REST = {
  map: 'map.broken_causeway.name',
  seconds: 252,
  defeated: 118,
  found: 2,
  materials: [{ id: 'ashstone', name: 'resource.ashstone.name', icon: 'ashstone', count: 4 }],
  vitality: 640,
  maxVitality: 1000,
  next: 'map.hollow_ravine.name',
  sky: 'dusk',
  stones: ['done', 'next', 'ahead'],
  left: { ...RESULT, outcome: 'left' },
};

/** The screens a menu shows, each set on the flow store as its way in would leave it. */
const SCREENS: Record<string, Record<string, unknown>> = {
  title: { screen: 'title' },
  journeys: { screen: 'journeys' },
  settings: { screen: 'settings' },
  archive: { screen: 'archive' },
  sanctuary: { screen: 'sanctuary' },
  result: { screen: 'result', result: RESULT },
  rest: { screen: 'rest', rest: REST },
  memory: { screen: 'memory', memories: ['the_keepers_hands'], afterMemory: 'title' },
  awakening: { screen: 'awakening' },
  ending: { screen: 'ending' },
};

interface Audit {
  small: string[];
  over: string[];
  wide: string[];
  unnamed: string[];
  tiny: string[];
  ringless: string[];
}

/** What the screen on show breaks of the rules (docs/game/13-ui-ux.md#rules), each named for the reader. */
async function audit(page: Page): Promise<Audit> {
  return page.evaluate(() => {
    const name = (e: Element) =>
      `${e.tagName.toLowerCase()}${e.getAttribute('data-testid') ? `[${e.getAttribute('data-testid')}]` : ''}.${[
        ...e.classList,
      ].join('.')} "${(e.textContent ?? '').trim().slice(0, 24)}"`;
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && Number(s.opacity) > 0;
    };
    // A control under a panel (the skill buttons under the pause panel) is not one the finger meets.
    const onTop = (e: Element) => {
      const r = e.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      // Scrolled out of view: measured all the same.
      if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return true;
      const hit = document.elementFromPoint(x, y);
      return !!hit && (e.contains(hit) || hit.contains(e));
    };
    // A control's target: a box the finger presses (an input inside its label: the label).
    const controls = [
      ...document.querySelectorAll(
        'button, a[href], select, input:not([type="hidden"]), [role="button"], [role="tab"], [role="option"], [tabindex]:not([tabindex="-1"])',
      ),
    ]
      .filter((e) => !e.closest('canvas'))
      .map((e) => (e instanceof HTMLInputElement && e.closest('label') ? (e.closest('label') as Element) : e))
      .filter((e, i, all) => all.indexOf(e) === i && shown(e) && onTop(e));
    const rect = (e: Element) => e.getBoundingClientRect();
    const small = controls
      .filter((e) => Math.round(rect(e).height) < 44 || Math.round(rect(e).width) < 44)
      .map((e) => `${name(e)} ${Math.round(rect(e).width)}×${Math.round(rect(e).height)}`);
    const over: string[] = [];
    for (let i = 0; i < controls.length; i++)
      for (let j = i + 1; j < controls.length; j++) {
        const [a, b] = [controls[i], controls[j]];
        if (a.contains(b) || b.contains(a)) continue;
        const [p, q] = [rect(a), rect(b)];
        const dx = Math.min(p.right, q.right) - Math.max(p.left, q.left);
        const dy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (dx > 2 && dy > 2) over.push(`${name(a)} / ${name(b)}`);
      }
    const vw = window.innerWidth;
    const wide = [...document.querySelectorAll('[data-screen] *')]
      .filter((e) => shown(e) && !e.closest('canvas') && (rect(e).right > vw + 1 || rect(e).left < -1))
      .filter((e) => {
        // Inside a box that scrolls sideways, an element may run past the window.
        for (let p = e.parentElement; p; p = p.parentElement)
          if (/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowX) && rect(p).right <= vw + 1)
            return false;
        return true;
      })
      .map(name)
      .slice(0, 8);
    const unnamed = controls
      .filter(
        (e) =>
          !(
            e.getAttribute('aria-label') ||
            e.getAttribute('aria-labelledby') ||
            (e.textContent ?? '').trim() ||
            e.getAttribute('title') ||
            (e instanceof HTMLInputElement && e.labels?.length) ||
            e.querySelector('input[aria-label]')
          ),
      )
      .map(name);
    const tiny =
      vw > 400
        ? []
        : [...document.querySelectorAll('[data-screen] *')]
            .filter(
              (e) =>
                shown(e) &&
                [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim()) &&
                Number.parseFloat(getComputedStyle(e).fontSize) < 14,
            )
            .map((e) => `${name(e)} ${getComputedStyle(e).fontSize}`)
            .slice(0, 12);
    return { small, over, wide, unnamed, tiny, ringless: [] };
  });
}

/** Tabs through the controls: each one focused shows a ring (an outline or a box shadow). */
async function rings(page: Page): Promise<string[]> {
  const ringless: string[] = [];
  await page
    .locator('body')
    .click({ position: { x: 1, y: 1 } })
    .catch(() => {});
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    const seen = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      // Shattered Ink's focus is a glow, not a box (ui/kit/ink/kit.css): that very glow, no other filter.
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.filter = 'var(--ww-ink-glow)';
      const glow = getComputedStyle(probe).filter;
      probe.remove();
      const ring =
        (glow !== 'none' && s.filter === glow) ||
        (s.outlineStyle !== 'none' && Number.parseFloat(s.outlineWidth) >= 2) ||
        s.boxShadow !== 'none';
      return ring
        ? ''
        : `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.textContent ?? '').trim().slice(0, 20)}"`;
    });
    if (seen) ringless.push(seen);
  }
  return [...new Set(ringless)];
}

for (const text of ['normal', 'larger'] as const) {
  test(`every menu screen at the ${text} text keeps the rules`, async ({ page, game, shot, isMobile }) => {
    await game.open();
    const found: Record<string, Audit> = {};
    for (const [screen, state] of Object.entries(SCREENS)) {
      await page.evaluate(
        ([state, text]) => {
          (window as unknown as { __game: Handle }).__game.flow.setState(state);
          document.documentElement.dataset.text = text;
        },
        [state, text] as const,
      );
      await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen', screen);
      await page.waitForTimeout(400);
      found[screen] = await audit(page);
      if (!isMobile) found[screen].ringless = await rings(page);
      await shot(`read-${screen}${text === 'normal' ? '' : '-larger'}`);
    }
    const broken = Object.fromEntries(
      Object.entries(found)
        .map(([s, a]) => [s, Object.fromEntries(Object.entries(a).filter(([, v]) => v.length))])
        .filter(([, a]) => Object.keys(a).length),
    );
    expect(broken).toEqual({});
  });
}

test('the HUD and the pause panel keep the rules at the larger text', async ({ page, game, shot }) => {
  await game.play();
  await page.evaluate(() => {
    document.documentElement.dataset.text = 'larger';
  });
  await page.waitForTimeout(300);
  const hud = await audit(page);
  await shot('read-hud-larger');
  await page.getByTestId('pause').click();
  await page.waitForTimeout(300);
  const pause = await audit(page);
  await shot('read-pause-larger');
  const strip = (a: Audit) => Object.fromEntries(Object.entries(a).filter(([, v]) => v.length));
  expect({ hud: strip(hud), pause: strip(pause) }).toEqual({ hud: {}, pause: {} });
});
