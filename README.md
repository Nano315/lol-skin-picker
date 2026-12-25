[![Tests](https://github.com/Nano315/lol-skin-picker/actions/workflows/test.yml/badge.svg)](https://github.com/Nano315/lol-skin-picker/actions/workflows/test.yml)
[![Release](https://img.shields.io/github/v/release/Nano315/lol-skin-picker)](https://github.com/Nano315/lol-skin-picker/releases)
[![Downloads](https://img.shields.io/github/downloads/Nano315/lol-skin-picker/total)](https://github.com/Nano315/lol-skin-picker/releases)
[![License: MIT](https://img.shields.io/github/license/Nano315/lol-skin-picker)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-informational)]()

**[Website](https://skinpicker.app)** · **[Download](https://github.com/Nano315/lol-skin-picker/releases/latest)** · **[Report an issue](https://github.com/Nano315/lol-skin-picker/issues)** · **[Rooms server](https://github.com/Nano315/skin-picker-rooms-server)**

# Skin Picker — Desktop

A desktop companion for League of Legends champion select that turns *"what skin should I play?"* into zero extra clicks — solo, or with a full premade.

Skin Picker is an Electron application that talks directly to the local League of Legends Client (LCU) to automatically roll, re-roll and coordinate skins during champion select. It runs standalone for solo queue and pairs with a dedicated real-time server to synchronize a whole team's skins by color, by thematic Skin Line, or a smart blend of both.

> ⚠️ Skin Picker isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
>
> Skin Picker interacts only with the local League Client (LCU) API to change cosmetic selection among skins and chromas **you already own** — it never modifies game files, never injects into the game process, and never unlocks content you don't own.

---

## Download

Grab the latest Windows installer from the [releases page](https://github.com/Nano315/lol-skin-picker/releases/latest) or from the [website](https://skinpicker.app). Updates are delivered automatically via `electron-updater`.

The installer is currently unsigned, so Windows SmartScreen shows a warning on first launch — click **More info** → **Run anyway**. That warning is about a certificate, not about what the app does: Windows shows it for any unsigned program. Every release is built from this public repository by GitHub Actions, so what you download corresponds to source code you can read, and the SHA-512 of each installer is published in the release's `latest.yml`.

---

## What it does

### Solo queue

- **Auto-roll on lock-in** — the moment you lock a champion, Skin Picker picks a random skin and chroma from what you own and applies it via the LCU.
- **Auto-roll ward skins** *(new, opt-in)* — when enabled in *Settings → Rolls*, a random ward skin from your inventory is silently applied each time you lock a champion (never the one you already have equipped, no UI noise). Respects *Keep this skin*.
- **Manual re-roll** — *Reroll* (`Space`), *Skin only* (`S`) and *Chroma* (`C`), usable at any point in champ select.
- **One sentence tells you where you stand** — *Rolling…*, *Applied in League*, *You only own the base skin*, or why League refused the change, with a *Try again* button.
- **History-aware picks** — each champion keeps a rolling window of recent rolls (configurable, default 5) so the same skin doesn't come back two games in a row.
- **Library** — browse every owned champion (mastery / skin-count / A–Z sort, search), drill down to per-skin and per-chroma include/exclude. Excluded entries never come up, neither in rolls nor in team themes; keep a single skin and the random will lock onto it, exclude everything and you get the base skin. *Reset* clears a champion's choices, *Undo* brings them back. Persists across sessions.
- **Keep this skin** — a button next to *Reroll* that holds your skin for a single game. While active: no auto-roll, no re-roll, and the owner of any premade you join cannot override your skin. Auto-resets at the end of each played game (a champ-select dodge does **not** disarm it).
- **Dynamic theming** — borders, glows and ambient animations adapt to the dominant color of whatever chroma is currently equipped.
- **Animated mascots layer** — Meeps, Poros and Lulu floating in parallax behind the UI.

### Premade rooms (real-time)

- **One-click invites** — *Copy invite link* gives a link that opens the room in your friend's app, or helps them install it first. The eight-character code (e.g. `JK6PR6W3`) works too, typed or pasted with the whole message, and online friends can be invited directly.
- **Play with your lobby** — when players in your League lobby have Skin Picker open, one click creates a room and invites them all.
- **See who you're waiting for** — one sentence (*Waiting for Zed to lock in. 2 of 3 ready.*) and one line per teammate: their current skin, updated in real time, and *Choosing…*, *Ready*, *No skin for this champion* or *Reconnecting…*.
- **Shared themes** — a chroma color, or a Skin Line (e.g. everyone Star Guardian, everyone PROJECT; chromas reset to base for visual consistency).
- **Auto-Apply** — once every member has locked a champion, the app applies one of the themes the most teammates can wear. On a tie, votes decide, then Skin Lines come first. Teammates who own no skin for their champion don't hold the others back, and the owner can *Start without* someone who isn't playing.
- **Team theme** — every skin line and color at least two of you can wear, the most shared first. The owner applies one with a click, or presses *Reroll team*; a teammate's click is a vote the whole room sees.
- **Synergy history** — the last three applied synergies (colors and skin lines tracked separately) are skipped when another one suits as many players.

### Social

- **Friend presence** — reads your LoL friends list via the LCU and surfaces who is online and currently running Skin Picker. The players in your League lobby show up too, friends or not, if they run it as well.
- **Direct invitations** — they never block the screen: in champ select, only a badge and a sound. They stay in the *Premade* tab until you answer or the room closes, and the friend who invited you sees *No answer yet* or *Declined*. When Skin Picker is behind another window, a Windows notification tells you, never during a game.
- **Identity handshake** — friends automatically see your current champion and skin selection.
- **Resilient socket** — the client auto re-identifies after any WebSocket reconnect; no session is ever lost.

### Quality of life

- **Short welcome** — two screens at first launch: what the app does, then *Start with Windows* and usage data. Replay them from *Settings → App*.
- **Companion window** — with a single screen, a small window beside League can replace the main one during champ select. Turn it on in *Settings → In champion select*.
- **Tray integration** — the close button keeps Skin Picker running in the system tray, so your next game still gets its roll. Click the tray icon or launch the app again to bring the window back; right-click → *Quit* to exit. Started with Windows, the app waits there until the League Client opens.
- **Smart window lifecycle** — hides itself during `InProgress` (active game) and comes back afterwards without taking the focus, at the size and place you left it, across restarts too. A window you minimized or closed stays that way.
- **Single-instance lock** — a second launch brings the existing window back instead of spawning a duplicate.
- **Auto-updates** via `electron-updater` and GitHub Releases — check 10 seconds after launch, then every 15 minutes.
- **Opt-in telemetry** — anonymous usage events (Aptabase) are disabled by default, gated by explicit consent, and revocable at any time from the settings panel.
- **Robust LCU polling** — adaptive interval with exponential back-off, works even if the League Client is slow to start.

---

## Interface

In champ select, the *Solo* tab fits without scrolling, down to a 900 × 540 window:

1. **Preview** — splash art of the current skin with its name, its chroma and what just happened, and a glow tinted from the chroma's dominant color.
2. **Chromas** — the ones you own for this skin, and the buttons that exclude this chroma, or the whole skin, from future rolls.
3. **Actions** — *Reroll*, *Skin only*, *Chroma*, *Keep this skin* and the *Auto-roll* switch.

Between games, it says whether Skin Picker is ready and shows your last picks. The *Premade* tab is where you see your team, copy the invite and pick the team theme (a skin line or a color). There too, the actions stay at the bottom of the window, whatever its size.

Text sizes, corner radii, colors and layers all come from `tailwind.config.ts`, and the shared pieces (`Button`, `Chip`, `GlassCard`, `Modal`…) from `src/components/ui/`. `design-system.test.ts` fails when a component uses any other size, radius or color.

---

## Architecture

| Layer | Stack |
|-------|-------|
| Desktop shell | Electron 30 |
| Renderer | React 18 + Vite 5 + TypeScript 5 + Tailwind 3 |
| Motion | Framer Motion |
| Game client integration | Custom LCU watcher (lockfile auth, HTTPS polling) |
| Real-time sync | Socket.IO client → Node.js + Express 5 + Socket.IO backend ([`skin-picker-rooms-server`](https://github.com/Nano315/skin-picker-rooms-server)) |
| State | Custom stores (`presenceStore`, `invitationStore`, `matchLockStore`, `historyStore`) — no Redux/Zustand/MobX |
| Testing | Vitest + Testing Library (unit + integration) |
| Logging | `electron-log` (rotating files) |
| Telemetry | Aptabase (opt-in) |
| CI/CD | GitHub Actions (test → release) |
| Packaging | `electron-builder` (NSIS installer, Windows x64) |

### LCU integration

- Reads the local LoL Client **lockfile** to obtain LCU credentials (port, password, protocol).
- Polls the local HTTPS API (`127.0.0.1`) with **adaptive intervals** — fast (2 s) while the client is running, slower when offline.
- Subscribes to gameflow phase changes, champion lock-ins, skin/chroma selection events and the friend presence feed.
- Reads who is in your League lobby, to offer them a room. It never changes the lobby.
- Writes the selected skin and chroma back through the LCU to apply each rolled pick.

### Real-time sync

- **Two independent Socket.IO connections** per client:
  - `rooms` — created on demand, handles room state and synergy computation.
  - `identity` — permanent, handles presence, League lobby mates and direct invitations with infinite auto-reconnect.
- Client emits `update-selection` on every skin change; server broadcasts `room-state` updates to the rest of the room.
- Server computes **color synergies** and **Skin Line synergies** in parallel and broadcasts both; the one shared by the most members is applied, votes breaking ties.
- A `CLIENT_VERSION` is sent on every handshake so the backend can gate incompatible clients.

### Data sources

| Source | Used for |
|--------|----------|
| **CommunityDragon** | Chroma color analysis, chroma asset URLs, `skinlines.json` & `skins.json` (Skin Line mapping, 24 h cache) |
| **Data Dragon** | Champion splash art |

---

## Getting started (development)

### Prerequisites

- Node.js ≥ 18
- League of Legends Client installed (Windows)

### Run the Electron app in dev mode

```bash
cd SkinPicker-Front
npm install
npm run dev
```

`npm run dev` starts Vite for the renderer and launches Electron against the dev bundle with hot reload on both the main process and the renderer.

### Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Vite + Electron, hot reload |
| `npm run build` | Production bundle + NSIS installer (stable channel) |
| `npm run build:beta` | Production bundle + NSIS installer (beta channel) |
| `npm run release` | Build + publish to GitHub Releases (stable) |
| `npm run release:beta` | Build + publish to GitHub Releases (beta) |
| `npm run lint` | ESLint over `src/` and `electron/` |
| `npm test` | Vitest (unit + integration) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest with V8 coverage |

### Environment files

| File | Committed? | Used by |
|------|-----------|---------|
| `.env.development` | ✅ yes | `npm run dev` |
| `.env.example` | ✅ yes | Reference template |
| `.env.production`, `.env.staging` | ❌ no (gitignored) | Regenerated by CI from GitHub Secrets at release time |

All `VITE_*` variables end up **inlined into the client bundle**. Only put values that are safe to ship publicly (Aptabase app key, public endpoints). Real secrets must stay server-side behind an API.

> ⚠️ Running `npm run build` / `npm run release` **locally** will produce a binary without the production Aptabase key (telemetry will silently no-op), because `.env.production` is only materialized inside the GitHub Actions workflow. Published releases are cut by pushing a `v*` tag — see `.github/workflows/release-front.yml`.

### Backend

Skin Picker's multiplayer features require the **Rooms server**. See the [`skin-picker-rooms-server`](https://github.com/Nano315/skin-picker-rooms-server) repository for setup.

---

## Release channels

| Channel | Purpose | `appId` | Auto-update feed |
|---------|---------|---------|------------------|
| **Stable** | End-user releases | `com.dumas.lolskinpicker` | `latest.yml` |
| **Beta** | Pre-release validation | separate `appId` | `beta.yml` |

Both channels install into separate `userData` folders and ship distinct icons, so they can run side by side on the same machine without stepping on each other's state. Each opens its own invite links (`skinpicker://` and `skinpicker-beta://`): their rooms live on different servers.

---

## Privacy & safety

- The app talks to the local LoL Client (`127.0.0.1` / LCU) and to the dedicated Skin Picker rooms server. To show who is online, that server gets your summoner name, your player ID, and those of your friends and League lobby. It keeps them in memory only, until you disconnect. Skin images and data come from CommunityDragon and Data Dragon, updates from GitHub. Nothing else, unless you turn telemetry on.
- Telemetry (Aptabase) is **off by default**. You can turn it on in the welcome screens, and turn it off at any time in the settings. Exact list of collected and excluded fields is shown in *Settings → App → What data is collected?*.
- Only cosmetic selection (skins and chromas) is modified on the client. Runes, summoner spells, champion selection and anything gameplay-related are never touched.

---

## License

MIT — see [LICENSE](LICENSE).

---

## Credits

- **CommunityDragon** for skin metadata, chroma assets and Skin Line mappings.
- **Data Dragon** for champion splash art.
- **Inter** by The Inter Project Authors, shipped with the app under the [SIL Open Font License](public/licenses/Inter.txt).
- **Electron**, **React**, **Vite**, **Tailwind CSS**, **Framer Motion**, **Socket.IO**, **Express** and the wider open-source ecosystem.

---

## Quick "how to use"

1. **Launch the LoL Client**, then launch Skin Picker. The app connects automatically.
2. **Solo:** lock a champion in champ select. Use the *Reroll* buttons or let *Auto-roll* decide. Visit the *Library* tab to curate which skins and chromas the random can pick from per champion, or click *Exclude this chroma* or *Exclude the whole skin* under the preview.
3. **Premade:** open the *Premade* tab, create a room and send the invite link (or invite a friend directly from the friends list). Once everyone has locked in, *Auto-Apply* coordinates the team. As room owner, press *Reroll team* for another shared theme, or click the one you want under *Team theme*.
4. **Hold your skin:** click *Keep this skin* next to *Reroll* to lock for a single game — others in the room see a small lock next to your name and the team theme skips you. The lock auto-resets when the game ends.

Enjoy 💙
