# Setting up a machine

## Every clone

1. **Node** 22.12 or newer (24 LTS recommended) and **pnpm 12**: `npm i -g pnpm@12`.
2. **Git** with **Git LFS** (`git lfs install` once per machine): the concept document, imported models and recorded
   audio are LFS files (`.gitattributes`).
3. Clone and install (collaboration.md#the-remote):

   ```bash
   git clone https://<your GitHub user>@github.com/DVC046/the_walking_world.git
   # a second clone on the same machine: … the_walking_world2
   cd the_walking_world
   git config user.name "<you>" && git config user.email "<your address>"
   pnpm install          # also: git hooks, a starting .env, the generated files
   ```

4. Edit `.env`: `DEV_NAME` (your handle), `DEV_SLOT` (0–3, unique on this machine), optional `DEV_LANE` (A–D).
5. Check: `pnpm check:fast`, then `pnpm dev` and open http://localhost:5530 (slot 0), `/?gallery` and `/?lang=qps`.

There is no database and no server before the MVP (ADR 0006): the browser keeps the profile.

## A phone

Touch is first-class. The browser's device view is good for layout; feel needs a real phone. `pnpm dev:phone` (card M0.D2)
serves the client on the network and prints its address as a QR code. Until it lands: `pnpm -F @ww/client exec vite --host`
and open `http://<this machine>:5530` on a phone on the same network; on Windows, allow Node through the firewall (private
networks) the first time it asks.

Plain http gives the **WebGL 2** renderer: WebGPU needs a secure context (ADR 0007). For **WebGPU** on Android, use USB:
enable USB debugging, open `chrome://inspect/#devices` on the desktop, *Port forwarding* 5530 to `localhost:5530` (or
`adb reverse tcp:5530 tcp:5530`), then open `http://localhost:5530` on the phone. An iPhone plays WebGL 2 over the network.

## e2e

Uses the installed Google Chrome (real GPU) locally; CI installs Chromium. `pnpm e2e smoke`. The default project is the
upright phone (390 × 844, touch); `--all` adds the small and the sideways phone, the tablet, the desktop and WebGL 2.

## Windows notes

- Keep `C:` from filling: put pnpm's store and `TEMP` on the project's drive.
- Run Vitest and `check:fast` from PowerShell: from Git Bash, tests can fail on `D:/` vs `d:/`.
- Playwright's web servers can outlive a run and hold their ports; the e2e teardown frees them.
- Vite caches a failed import: create a file before importing it while `pnpm dev` runs.
- Never edit client files during an e2e run (Vite reloads and the spec fails).
- Use the editor tool or a script file for multi-line edits: shell heredocs mangle backticks.
- No Python or Blender needed: every tool is Node (gltf-transform, sharp).
