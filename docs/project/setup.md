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

Touch is first-class. The browser's device view is good for layout; feel needs a real phone.

`pnpm dev:phone` (`tools/scripts/dev-phone.mjs`) regenerates, serves the client on the network on this slot's port
(5530 + 10 · `DEV_SLOT`) and prints the address as a QR code, with any other addresses of this machine below it. On
Windows it also reads the firewall's rules for Node and the network's category and says when the phone is likely to be
kept out. Ctrl+C stops it.

- **iPhone:** open the Camera, point it at the QR code, tap the link (Safari). Same Wi-Fi as the computer.
- **Android:** the Camera or Google Lens reads the code (some phones: the QR icon in the quick settings); open it in
  Chrome. Same Wi-Fi as the computer.

Plain http gives the **WebGL 2** renderer: WebGPU needs a secure context (ADR 0007). For **WebGPU** on Android, use USB:
enable USB debugging, open `chrome://inspect/#devices` on the desktop, *Port forwarding* 5530 to `localhost:5530` (or
`adb reverse tcp:5530 tcp:5530`; your slot's port), then open `http://localhost:5530` on the phone. An iPhone plays
WebGL 2 over the network.

**When the phone does not open it** (it spins, then "can't connect" or a timeout):

1. **Same network.** The phone on the computer's Wi-Fi, not on mobile data nor a guest network; a guest or office
   network that isolates its clients keeps them apart: use a phone hotspot with the computer joined to it, or USB.
2. **The right address.** A machine with VPN or virtual adapters prints several; try the `or:` lines.
3. **The Windows firewall** (the script's `⚠` or `✖` line). Make the network Private (Settings > Network & Internet >
   the network > Properties), then Windows Security > Firewall & network protection > *Allow an app through
   firewall* > Change settings > Node.js: tick Private. A *block* rule for Node (from a "Cancel" at the first prompt)
   beats an allow: remove it in *Windows Defender Firewall with Advanced Security* > Inbound Rules. A managed (domain)
   machine may forbid both: use USB (above) or a hotspot.
4. **macOS:** System Settings > Network > Firewall > Options: allow incoming connections for node.
5. **Check from the computer:** the printed address opens in its own browser? Then the server is fine and the network
   or the firewall is in the way.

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
