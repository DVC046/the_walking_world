// A profile on the device for a spec: the page opened, the profile it holds changed by `patch` and written to both
// stores as the host keeps them (apps/client/src/platform/storage.ts), the page opened afresh on it.
import type { Page } from '@playwright/test';
import { expect } from './test';

type Handle = { profile(): Record<string, unknown> };

/** The profile as the page holds it (the dev handle's `profile()`). */
export const profileOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.profile());

export async function withProfile(
  page: Page,
  open: () => Promise<void>,
  patch: Record<string, unknown>,
): Promise<void> {
  await open();
  const text = JSON.stringify({ save: 'e2e', rev: 1, profile: { ...(await profileOf(page)), ...patch } });
  await page.evaluate(
    (text) =>
      new Promise<void>((resolve, reject) => {
        localStorage.setItem('ww.profile', text);
        const db = indexedDB.open('the_walking_world', 1);
        db.onerror = () => reject(db.error);
        db.onsuccess = () => {
          const tx = db.result.transaction('texts', 'readwrite');
          tx.objectStore('texts').put(text, 'ww.profile');
          tx.oncomplete = () => {
            db.result.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    text,
  );
  await open();
  expect(await profileOf(page)).toMatchObject(patch);
}
