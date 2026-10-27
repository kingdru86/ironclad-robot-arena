# IRONCLAD Robot Arena

Single-character robot combat against AI enemies, with ten equipment slots, Diablo-inspired attributes, and Conquer-style Battle Power. Accounts retain three alternate characters and one shared bank.

## Run in Docker

Run `docker compose up --build`, then open `http://127.0.0.1:8787`. Stop with `docker compose down`. The named `game-data` volume keeps the local D1 database and an automatically generated IP-hash salt between launches; `docker compose down -v` removes that local data.

Compose starts two containers on an internal `arena` network. `game` runs the built Cloudflare Worker with local D1 and applies pending SQL migrations on startup. `gateway` exposes the game on **loopback only** and supplies one fixed local demo identity, since Sites sign-in headers do not exist outside Sites. The gateway discards any identity or client-IP headers from the browser. This mode is for one developer on their own computer; it has no real login, logout, or one-account-per-person security and must not be exposed to the internet. The published Sites game continues to use Sites authentication and its production database.

To run two isolated copies side by side, use different Compose project names, image tags, and ports. Run each command from the checkout of the version you want:

```sh
IRONCLAD_PORT=8787 IRONCLAD_IMAGE=ironclad:a docker compose -p ironclad-a up --build -d
IRONCLAD_PORT=8788 IRONCLAD_IMAGE=ironclad:b docker compose -p ironclad-b up --build -d
```

Each project receives its own D1 volume. The server selector records a managed world ID in one game database; it does not route players to another container. Connecting independent versions for real players will require a shared account/character service, authenticated server gateway, and a separate match transport or relay. Per-server banks and cross-server transfers will also need explicit rules. Do not point multiple independent game containers at the same local D1 volume.

## Account saves

Cloudflare D1 stores three characters per server in `server_robot_saves`, keyed by authenticated user and server. Each server has its own character stats, progression, equipment, inventories, loadouts, and bank shared by only that server's three characters. Existing account-wide saves are copied once to the currently selected server; the other server rosters begin empty. Existing two-character saves gain a third slot without replacing either existing build. `/api/builds` accepts only the stable Sites-authenticated user ID from the request headers. JSON payloads are validated on the server. A revision check prevents stale devices from overwriting newer saves. Database failure and sign-in states are visible in the garage.

The homepage offers Create Account and Log In. Sites handles sign-in; new authenticated players choose a unique callsign in `player_accounts`. Callsigns and character saves use the same stable user ID, so registration does not replace prior equipment, builds, or match history. Sign out returns to the homepage. The published Site's audience is managed separately from these game accounts.

Registration allows one new game account per Cloudflare connection IP. It requires the edge-provided `CF-Connecting-IP` header and the `ACCOUNT_IP_SALT` runtime secret; registration fails closed if either is absent. The database stores a keyed HMAC, not the raw IP, and a unique constraint resolves simultaneous registration attempts. Existing accounts created before this rule are bound on their next visit when possible without deleting or locking them. Shared networks and changing IP addresses make this an imperfect anti-multiaccount rule; authenticated user ID remains the account owner. The secret name is documented in `.env.example` and its production value is stored in Sites.

`/admin` contains one protected Server Management section. Administrators can maintain between 1 and 24 servers and edit each server's public number, name, motto, description, status, and entry availability. New servers receive a permanent ID. Removing a server hides it from selection while preserving its characters, banks, fights, and settings. Access is restricted by the comma-separated `ADMIN_USER_IDS` server environment variable and enforced again by the write API. The local Docker demo identity is granted administration access automatically.

After registration or login, players land on `/servers` to choose an active server, then enter `/newspaper` before the Garage. The current server is persisted on `player_accounts` and can be changed from the Newspaper. The server gate shows the saved level, frame, archetype, and Battle Power for each character on every active server. New match records keep the server ID they were fought under, and match history and loot claims use only the active server. A compact `server_results` ledger retains each new match’s server, mode, and result after detailed replays are pruned. Legacy matches retain a null server ID and are not backfilled with a guessed server.

Newspaper announcements describe shipped game features. The private activity feed combines saved matches with account, server selection, equipment, bank, loot, and sale events from `player_activity`. Registration notices are account-wide; combat, equipment, bank, loot, and income records appear only in the server where they occurred. Income is shown only for recorded silver transactions; no placeholder prices or rewards are assigned. Each server's three characters share that server's bank vault and can move unequipped items through it. Only the selected character enters combat. Every opponent is an independent AI enemy; old friend-room matches remain in history, but new friend duels are unavailable.

Existing device-local builds are read once as migration input when that account has no database record. Database records take precedence. The application no longer writes builds to browser storage. New devices load the same account save.

The UI and canvas assets live in `public/game`; combat runs locally against AI. Account saves and match records persist in the database. Shared world presence and multiplayer exploration are future work.

## Equipment inventory

The armory now includes live rarity-colored item cards, account-persisted inventories, server-generated loot/crafting, equip/unequip, enhancement, Endowment, sockets/gems, set effects and the two–Crafted Mythic equip limit. Existing gear migrates once. See `ITEM-SYSTEM.md` for the recovered rules and explicit unrecovered mechanics; do not replace those gaps with claimed original numbers.

## NPC robots

A lightweight local AI controls Sentinel, Reaper, or Spectre as independent enemies. It routes around cover, maintains weapon range, evades visible projectiles, and recharges its energy. Three difficulty settings change reactions and aim, with no stat multipliers or external inference calls. Enemy profile and difficulty are part of the existing database save payload.

## Validation

- `node scripts/test-npc-ai.mjs` simulates all nine preset/difficulty combinations and checks routing, evasion, energy behavior, and loadout isolation.
- `node scripts/test-database.mjs` tests the API against a temporary SQLite database, including reopen persistence, user isolation, validation, and revision conflicts.
- `node scripts/test-cloud-client.mjs` tests load/save, cross-client reload, failures, retries, and conflict recovery.
- `node node_modules/typescript/bin/tsc --noEmit`

Use the Sites workflow for dependency installation, build, migrations, and publication. The schema and generated migrations are in `db/` and `drizzle/`. Local and production databases are separate. Never put credentials or runtime data in source control.
