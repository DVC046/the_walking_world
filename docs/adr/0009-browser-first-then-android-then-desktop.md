# 0009 · Browser first, then Android, then desktop

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The director wants the browser build first, then Android, then a desktop build with Electron. The concept named Android and
iOS.

## Decision

One web build. `apps/client/src/platform/` is the only code that knows where it runs. After the MVP, Android wraps the build
with Capacitor (M6) and desktop with Electron (M7; its preload sets `window.walkingWorldDesktop`); each adds native parts
behind the platform functions and its own host. iOS can follow with the same Capacitor shell.

## Consequences

- No native code before the MVP; the PWA covers installing and offline play (M5.D1).
- Shell-only features (files, haptics, back button, wake lock) are platform functions from day one, with web versions.
