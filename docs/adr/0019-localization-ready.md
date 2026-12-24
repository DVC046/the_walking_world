# 0019 · Ready for other languages from the start

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The game is for a wide audience on phones; adding languages late means hunting strings.

## Decision

Every player-visible text is a key (`t('…')`) in `packages/game-data/locales/en/*.json`, with plurals and a pseudo-locale
(`?lang=qps`) for long text; fonts per script.

## Consequences

- Layouts must survive 40 % longer text; e2e looks at the pseudo-locale.
- Content names come from keys, so the Archive and memories are translated with the rest.
