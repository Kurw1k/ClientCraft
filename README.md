# ClientCraft

Cross-platform Minecraft **client** launcher (Windows / Linux / macOS) built with Electron, TypeScript, React and Vite — the client-side counterpart of [ServerCraft](https://github.com/Kurw1k/CraftPulse) (formerly CraftPulse) server launcher, in the same style and with the same UX.

**Developer: Kurw1k**

## Features

- **Client loaders**: Vanilla, Fabric, Forge, NeoForge with dynamic version lists from official APIs (Mojang, Fabric Meta, Forge/NeoForge Maven). Manual refresh supported.
- **One-click installation**: downloads the client, libraries (including legacy natives), asset index and all assets, log config, then installs the loader:
  - Fabric via the official profile JSON;
  - Forge / NeoForge via their official `--installClient` installers.
- **Accounts**:
  - **Microsoft** — OAuth 2.0 device-code flow (Xbox Live → XSTS → Minecraft Services → profile), automatic token refresh, skin in the account list;
  - **Offline** — nickname with a standard offline UUID, for singleplayer and `online-mode=false` servers.
- **Game launch**: classpath/argument assembly with rule evaluation (OS, arch, features), legacy `minecraftArguments` support, virtual assets for old versions, extra JVM arguments, per-instance Java and memory (`-Xms`/`-Xmx`), isolated game directories.
- **Java runtime management**: finds system JVMs, downloads Eclipse Temurin JDK 8/17/21/25 into `runtimes/`, auto-selects by Minecraft version (`javaVersion.majorVersion`, Java 25 for 26.x).
- **Console** (xterm.js) with ANSI colors: live stdout/stderr log of the game, scrollback preserved across instance switches.
- **Real-time metrics** (CPU / RAM / uptime) with sparklines; process stop / force kill.
- **Modrinth & CurseForge tabs**: search filtered by Minecraft version and loader; version picker with rollback to older files; installed mods list with enable/disable (`.jar` ↔ `.jar.disabled`), delete, source metadata, outdated highlight and “Update all”; release channels (release/beta/alpha) in app settings.
- **Mod dependencies**: before installing or updating, ClientCraft resolves required dependencies (Modrinth and CurseForge, recursively) and offers to install them automatically. A warning dialog lists the missing dependencies and lets you decline, installing/updating only the mod itself.
- **Per-instance settings**: name, notes, Java, memory, extra JVM args; open instance folder / `mods/` / `saves/`; safe delete with confirmation.
- **Isolated data**:
  - Windows: `%APPDATA%/ClientCraft` (cache in `%LOCALAPPDATA%/ClientCraft/cache`)
  - Linux: `~/.config/ClientCraft`
  - macOS: `~/Library/Application Support/ClientCraft`
- **Languages**: Russian and English (auto-detected from the system locale on first run).

## Stack

| Layer | Technologies |
|-------|--------------|
| Shell / Main | Electron, TypeScript, Node.js |
| Renderer | React, Vite, Tailwind CSS |
| Console | @xterm/xterm, @xterm/addon-fit |
| APIs | Mojang, Fabric Meta, Forge/NeoForge Maven, Modrinth v2, CurseForge v1, Microsoft identity platform, Xbox Live, Minecraft Services, Adoptium |

## Microsoft sign-in setup

The Microsoft device-code flow needs an Azure Application (client) ID:

1. Open [Azure Portal → App registrations](https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade) and create a new registration.
2. In **Authentication**, enable **Allow public client flows**.
3. Copy the **Application (client) ID** into *ClientCraft → App Settings → Microsoft account*.

No redirect URI is required for the device-code flow. Tokens are stored locally in `accounts.json` inside the app data folder (not encrypted — keep the folder private).

## Build

```bash
npm ci
npm run build        # typecheck + build main/preload/renderer bundles
npm run dist:win     # Windows NSIS installer (.exe)
npm run dist:linux   # Linux AppImage + .deb + .tar.gz
npm run dist         # all platforms (win/linux/mac)
npm run dev          # development mode
```

Built artifacts are placed in `release/`.

## Notes & limitations

- Forge/NeoForge installation requires a suitable Java (auto-downloaded if missing).
- Old Forge versions with legacy installers may use different CLI flags and are not guaranteed to work.
- Downloaded jars are not verified by SHA-1 (size check only).
- CurseForge search/download requires a free API key from `console.curseforge.com`.
- The server launcher (ServerCraft, formerly CraftPulse) lives in a separate repository and is not part of this build.

## License

MIT — Copyright © 2026 Kurw1k
