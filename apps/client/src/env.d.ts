/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Where opted-in playtest metrics go (card M5.D3); empty: they stay on the device. */
  readonly VITE_METRICS_URL?: string;
}

interface Window {
  /** The development handle (main.tsx); absent in production. */
  __game?: unknown;
}
