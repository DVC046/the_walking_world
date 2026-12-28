# Release

A static site: the production build of `apps/client` with its models, served by any static host with HTTPS
(technical-design.md#release). One script, `tools/scripts/release.mjs` (card M5.D4).

## The release command

`pnpm release [--checks full|fast|none] [--force] [--allow-dirty]`:

1. refuses a tree with changes (a release is a commit) and a version already shipped (its `v<version>` tag on another
   commit: raise `version` in `apps/client/package.json`, which the game shows as `__APP_VERSION__`);
2. `pnpm gen`, then the checks: `pnpm check` by default (`fast`: `check:fast`; `none`: a trial), output in `.logs/`;
3. a production build (`vite build --mode production`, never the `profile` build) into `releases/<version>/site/`;
4. [no development code](#no-development-code), else nothing is packed;
5. writes `site/_headers` ([hosts](#hosts)), `release.json` (version, commit, rules version, worker version, checks,
   whether metrics have a collector, files, bytes, one hash of them) and `CHANGES.md`: the changelog lines (the live file
   and the archive's) added since the last deployed version's tag; the first release holds them all.

`releases/` is gitignored; `--force` packs a version again. A trial (`--checks` other than `full`, or `--allow-dirty`)
is never deployed. The e2e areas (`pnpm e2e --all`) run at the gate, not here.

`pnpm release serve [version] [--port N]` serves the newest (or the named) release folder on 5536 + 10 × `DEV_SLOT`
with the same headers as `_headers`: it loads, goes offline and plays as a host would serve it (checked by hand,
playtest.md, 2026-12-25). `pnpm release scan <dir>` runs the development-code check alone on any build folder.

## No development code

The dev panel, the dev handle and the replay player are lazy imports under `import.meta.env.DEV` (Play.tsx,
main.tsx); a production build drops them. The check reads what the browser runs (`.js`, `.css`, `.html`; not the
sourcemaps, which quote the imports' paths) for strings that survive minification: `dev-spawn` (the dev panel,
M1.D2), `__game` (the dev handle), `ww-replay/` (the replay player, the only caller of `playWithCheats`, whose name a
minifier mangles), `playWithCheats` (an unminified build); and refuses the dev modules' own chunks by name
(`DevPanel-`, `DevShapes-`, `ReplayLoad-`, `SaveReplay-`). A `profile` build fails it (eight findings);
`tools/validation/src/release.test.ts` holds a clean folder and one of each.

## Hosts

`pnpm release deploy <host> [version] [--dry-run] [--no-tag]`: the director, once a host is chosen (M5.G1), puts its
keys in `.env` (or CI's secrets) and runs one command. It refuses a trial, development code, a missing key; prints the
command with the keys' values hidden; on success tags `v<version>` at the release's commit and pushes the tag, so the
next `CHANGES.md` starts there. A failed deploy leaves the host serving what it served.

| Host | `.env` keys | Command |
| ---- | ----------- | ------- |
| `netlify` | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | `npx netlify-cli deploy --dir site --prod` |
| `cloudflare` (Pages) | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PAGES_PROJECT` | `npx wrangler pages deploy site` |
| `rsync` (any server over SSH) | `DEPLOY_RSYNC_TARGET` (`user@host:/path/`) | `rsync -az --delete site/ <target>` |

Caching, so a new version reaches players at their next load (client.md#offline): `/`, `/index.html`, the game's
`/play/` and its `index.html` (site.md#the-route), `/sw.js`, `/manifest.webmanifest` and `/models/manifest.json` are
`no-cache`; `/assets/*`, the hashed models and the paintings (`/art/*`) are immutable for a year; `/icons/*` a day. Netlify and Cloudflare Pages read `site/_headers`, which gives each file one Cache-Control
rule (both hosts join a header that two rules set; Cloudflare reads 100 rules at most, the script fails past that).
On a server of your own (rsync) the same rules go in its configuration, e.g. nginx: `location = /sw.js` (and the other
`no-cache` paths) `add_header Cache-Control no-cache;`, `location /assets/` `add_header Cache-Control "public,
max-age=31536000, immutable";`.

## Versions, offline updates, rollback

The version is `apps/client`'s; the service worker's own version is a hash of the build's files, so any change of a
file reaches an installed game, which takes it at the title, never mid-map (client.md#offline). A save is never
broken by a release: the host's migrations run first (ADR 0023). Rollback: `pnpm release deploy <host> <older
version>` from a kept `releases/<older>/` (CI keeps each release 30 days as an artifact); its tag already exists at
its commit, so none is added.

## CI

`.github/workflows/release.yml`, by hand (Actions → Release): `pnpm release` with every check, `releases/` as an
artifact, and with a host chosen the deploy (keys as repository secrets, `CLOUDFLARE_PAGES_PROJECT` and
`VITE_METRICS_URL` as variables). `ci.yml` runs the checks and the smoke by hand until M5.G1 uncomments its push
trigger (testing.md#ci).
