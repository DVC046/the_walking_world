// The client's localization (docs/systems/i18n.md). English is bundled; other released locales
// load as their own chunk. `?lang=qps` shows the pseudo-locale in development builds.
// The catalogs alone (not the content registry): the title's first load needs no more.
import { LOCALE_LOADERS, LOCALE_META, SOURCE_CATALOG, SOURCE_LOCALE } from '@ww/game-data/i18n';
import {
  type Catalog,
  createTranslator,
  fontFamily,
  type MessageParams,
  pseudoCatalog,
  type Translator,
} from '@ww/i18n';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { updateSettings, useSettings } from '../settings/settings';

/** Development: the keys translated since the page loaded (the translator kit's context). */
function recordUse(key: string): void {
  const w = window as unknown as { __i18nSeen?: Set<string> };
  w.__i18nSeen ??= new Set();
  w.__i18nSeen.add(key);
}

function initialLocale(): string {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  const chosen = useSettings.getState().language;
  if (import.meta.env.DEV && (fromUrl ?? chosen) === 'qps') return 'qps';
  const wanted = [fromUrl, chosen, ...navigator.languages.map((l) => l.split('-')[0])];
  return wanted.find((l): l is string => !!l && !!LOCALE_META[l]?.released) ?? SOURCE_LOCALE;
}

interface I18nValue {
  locale: string;
  translator: Translator;
  /** A locale code, or null to follow the device. */
  setLocale(code: string | null): void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState(initialLocale);
  const [catalog, setCatalog] = useState<Catalog>(() =>
    locale === 'qps' ? pseudoCatalog(SOURCE_CATALOG) : SOURCE_CATALOG,
  );

  useEffect(() => {
    let live = true;
    const loader = LOCALE_LOADERS[locale];
    if (locale === 'qps') setCatalog(pseudoCatalog(SOURCE_CATALOG));
    else if (!loader) setCatalog(SOURCE_CATALOG);
    else
      loader()
        .then((c) => live && setCatalog(c))
        .catch(() => live && setCatalog(SOURCE_CATALOG));
    const meta = LOCALE_META[locale];
    document.documentElement.lang = locale === 'qps' ? 'en' : locale;
    document.documentElement.dir = meta?.direction ?? 'ltr';
    // Scripts beyond Latin bring their own families (docs/systems/i18n.md#fonts); Latin-only locales
    // keep the kit's tokens.
    const style = document.documentElement.style;
    if (meta?.fonts.length) {
      style.setProperty('--ww-font-display', fontFamily(meta.fonts, 'display'));
      style.setProperty('--ww-font-body', fontFamily(meta.fonts, 'body'));
    } else {
      style.removeProperty('--ww-font-display');
      style.removeProperty('--ww-font-body');
    }
    return () => {
      live = false;
    };
  }, [locale]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      translator: createTranslator({
        locale,
        catalog,
        fallback: SOURCE_CATALOG,
        onMissing: import.meta.env.DEV ? (key) => console.warn(`[i18n] missing key ${key}`) : undefined,
        onUse: import.meta.env.DEV ? recordUse : undefined,
      }),
      setLocale(code) {
        updateSettings({ language: code });
        setLocaleState(code ?? deviceLocale());
      },
    }),
    [locale, catalog],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The device's first released language, else the source. */
function deviceLocale(): string {
  const wanted = navigator.languages.map((l) => l.split('-')[0]);
  return wanted.find((l): l is string => !!l && !!LOCALE_META[l]?.released) ?? SOURCE_LOCALE;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n outside the I18nProvider');
  return value;
}

/** `const t = useT(); t('ui.title.play')` */
export function useT(): (key: string, params?: MessageParams) => string {
  const { translator } = useI18n();
  return translator.t;
}

/** The language picker's choices: released locales by their own names (and the pseudo-locale in development). */
export function languageOptions(): { code: string; nativeName: string; direction: 'ltr' | 'rtl' }[] {
  const released = Object.values(LOCALE_META)
    .filter((m) => m.released)
    .map((m) => ({ code: m.code, nativeName: m.nativeName, direction: m.direction }))
    .sort((a, b) => a.nativeName.localeCompare(b.nativeName));
  return import.meta.env.DEV
    ? [...released, { code: 'qps', nativeName: '[Ƥşéûδô]', direction: 'ltr' }]
    : released;
}
