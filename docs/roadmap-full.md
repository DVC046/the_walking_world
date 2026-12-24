# After the MVP: the full release in outline

A summary on purpose, not a plan with cards. Each milestone starts with a planning card (`M<n>.G0`) that turns its
lines into cards, using what the MVP taught. The order may change at the MVP gate (M5.G1); the numbers M6 to M12
are names, not promises.

| Milestone | Goal | In short |
| --------- | ---- | -------- |
| **M6 · Android** | In the Play Store as the same game | A Capacitor shell round the web build: back gesture, haptics, files for export, a Capacitor host for the profile with Android backup; store page, data safety form, test track; performance on weak phones. iOS can follow with the same shell |
| **M7 · Desktop** | A program for Windows, then macOS and Linux | An Electron shell (preload sets `window.walkingWorldDesktop`) with its own window, saves in the user folder through an Electron host, updates by itself, gamepad through the input boundary, wide layouts; a page on Steam or itch.io |
| **M8 · The detailed rework** | The game looks like its Compendium | The detailed models from the Compendium's redesigns and prompts: the Last Pilgrim and its attachments first, then the Wayfarer, the Hollow, the Maw, the sites and the Ashen Marches' terrain; animation clips by hand; recorded sound and the score of the colossus's theme |
| **M9 · Chapter 2 and online** | The journey goes on | Chapter 2 "The Forest That Breathes" (the Verdant Hollows): maps, Hollow, a boss, memories; the deep journey; cloud saves and accounts (optional, guest first) through a remote host; a Node + PostgreSQL server |
| **M10 · A deeper colossus and Wayfarer** | More ways to grow | Upgrades for legs, head, chest and core; equipping supports; sanctuary rooms (forge, archive, memory hall, garden); companion creatures; the Wayfarer's weapons (resonance spear, twin blades, a bow), relics, armour, skill modifications |
| **M11 · Public launch** | Open to all, and able to carry itself | Fair monetisation: optional rewarded ads after a map in the store apps, one purchase to remove ads, cosmetics that never give an advantage (outfits, weapon looks, colossus armour styles, energy colours, sanctuary decorations), paid regions or story expansions; more languages; launch material |
| **M12 and on · Living game** | Something new, regularly | Chapters 3–5 (Drowned Cities, Crystal Reaches, the Core of the World) and the endings; rescue, ritual and hunt encounters; an adaptive director; a daily journey (one seed for everyone, a server that replays logs); seasons that punish nobody |

## What must be true first

- **M6 and M7** need the MVP's numbers to be good in the browser: people who finish journeys and who return.
- **The rework** needs the director's choice of look (images from the Compendium's prompts) and of a 3D tool or an
  artist.
- **M9** needs a server and its running costs, privacy texts and an account system decision.
- **M11** needs decisions on prices, payment and ad providers, legal texts and ages, and the director's store accounts.

## What the MVP already prepares

One build with all platform matters behind `platform/` · a host seam for every place a profile can live · seeds and
logs that a server can replay · contracts and prompts for every asset, and a colossus whose attachments sit on sockets ·
regions, modules, encounters, Hollow, boons and upgrades as data · keys for every text · an input boundary that takes a
gamepad · rules versions, so balance can change under saved journeys.

## Rough size

Compared with M0 to M5 together as 1: M6 0.15 · M7 0.15 · M8 0.5 (the colossus is most of it) · M9 0.5 · M10 0.45 ·
M11 0.25 · each later chapter 0.3 to 0.4. To be estimated again at each planning card.
