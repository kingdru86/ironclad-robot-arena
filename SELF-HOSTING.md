# Ironclad self-hosting

This is a separate Node/MySQL build. The existing ChatGPT Sites build, D1
database, and deployment remain available. For an existing WebHostingCore
installation, use the ready-to-extract release folder and follow
[FOLDER-INSTALL.md](FOLDER-INSTALL.md). It uses your existing MySQL,
phpMyAdmin, Nginx, and cron jobs; it does not require a new Compose stack.
The game still requires a running Node 24 process. The Docker instructions
below remain available for hosts that choose that deployment method.

Do **not** publish the existing `compose.yaml`/`scripts/local-gateway.mjs`:
those are a localhost demo that injects a fixed test identity.

## Required infrastructure

- Docker/Portainer host with Node 24-compatible image support.
- Existing MySQL 8 server reachable from the game container on VLAN
  `10.0.20.0/24`. Use a dedicated empty database and dedicated account.
- Existing WebHostingCore Nginx container published at `10.0.20.10:80`,
  attached to the same Docker network as `hosting-ironclad-game`.
- Cloudflare Tunnel route `ironclad.kingdru.cc` to that Nginx listener.
  TLS terminates at Cloudflare; Nginx passes the original HTTPS origin.

The observed installation uses the `webhosting-network` Docker network and
keeps the game at `/opt/webhosting/websites/ironclad/game`, outside the public
web root. Keep private credentials in `.env`, not in the release ZIP or Git.

## Installation

1. In phpMyAdmin (or with your MySQL administrator), create a new `ironclad`
   database with `utf8mb4` and a dedicated `ironclad_app` user. Grant that user
   `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER`, `INDEX`, and `DROP`
   **only on that database**. Keep the existing MySQL databases untouched.
2. Find the Docker network shared by WebHostingCore Nginx. Set
   `WEBHOSTINGCORE_NETWORK` to its actual name in Portainer's stack variables.
3. Copy `.env.production.example` to `.env.production` on the server. Fill in
   the MySQL host on VLAN `10.0.20.0/24`, database user/password, two different
   random 64-character secrets, and the public origin
   `https://ironclad.kingdru.cc`. Keep this file outside Git and limit its
   permissions. `IRONCLAD_PROXY_SECRET` must also be set in Nginx's private
   configuration. Mount a CA file and set `MYSQL_SSL_CA` if MySQL uses TLS.
4. Build the image and initialize the empty database. Run the migration
   command **once** before starting the game:

   ```sh
   docker compose -f compose.production.yaml build ironclad-game
   docker compose -f compose.production.yaml run --rm --no-deps ironclad-game node scripts/selfhost/migrate.mjs
   docker compose -f compose.production.yaml up -d ironclad-game
   ```

5. Add `deploy/nginx-production.conf.example` as a server block in the existing
   Nginx configuration. Replace the proxy secret; attach Nginx to the same
   Docker network. Configure `set_real_ip_from` for the **specific** trusted
   Cloudflare Tunnel container/IP, then enable `real_ip_header
   CF-Connecting-IP`. Test Nginx locally before reloading it. Direct traffic
   to `ironclad-game:8080` without the shared secret receives 403.
6. Point the Tunnel's public hostname to the existing Nginx service at
   `http://10.0.20.10:80`. Ensure the Cloudflare DNS/public hostname entry for
   `ironclad.kingdru.cc` resolves publicly; the private LAN Nginx route alone
   does not create a public DNS record. Verify sign-up, login, world selection,
   robot creation, combat,
   reward claim, Garage, shop, Forge, Actives, Hall of Fame, admin permissions,
   and logout on the actual domain and a phone before opening it to players.

The self-hosted game exposes only port 8080 on its Docker network. Its Vinext
server binds loopback inside the game container. No fixed demo identity is
accepted. Password sessions are HTTP-only, SameSite=Lax, and Secure on the
configured HTTPS origin. The gateway removes caller-supplied authentication
and client-IP headers before passing a request to the game.

To grant an owner account admin access, first let that person register, then
look up their `user_id` in `player_credentials` by username in phpMyAdmin.
Set `ADMIN_OWNER_USER_ID` to **that exact ID** and restart the game. Never use a
default admin account or put a password in this setting.

## Backups and safe updates

Back up the MySQL database before every schema update. Create a persistent
backup directory owned by UID 1000 and set `IRONCLAD_BACKUP_PATH` to it. Run:

```sh
docker compose -f compose.production.yaml --profile maintenance run --rm backup
```

The script writes a timestamped compressed SQL dump; retain off-host copies
and test a restore into a **separate** database. `compose.production.yaml`
never initializes or deletes a MySQL volume. For a GitHub update:

```sh
git pull --ff-only
docker compose -f compose.production.yaml build ironclad-game
docker compose -f compose.production.yaml --profile maintenance run --rm backup
docker compose -f compose.production.yaml run --rm --no-deps ironclad-game node scripts/selfhost/migrate.mjs
docker compose -f compose.production.yaml up -d --no-deps ironclad-game
```

The migration runner hashes each applied SQL file, refuses edits to applied
migrations, and does not wipe existing player tables. A failed DDL migration
is marked `failed` and requires backup-based operator review rather than an
automatic retry. Add future changes as new numbered files under `mysql/`.
The generated baseline is for an **empty** MySQL database; it represents the
final schema after SQLite migration 0040. Never run it over an existing game
database. The original SQLite/D1 migration history remains in `drizzle/`.

The existing Sites player database is separate. This change does not copy
accounts or characters from Sites to MySQL. A production cutover that needs
those records requires an authorized D1 export and an identity-preserving
import, followed by record-count and character-save verification.

## Development

`compose.development.yaml` creates an isolated MySQL 8.4 database and a local
Nginx proxy at `http://localhost:8788`. It uses clearly marked test-only
credentials and a separate persistent volume. Initialize it with:

```sh
docker compose -f compose.development.yaml build game
docker compose -f compose.development.yaml up -d mysql
docker compose -f compose.development.yaml run --rm game node scripts/selfhost/migrate.mjs
docker compose -f compose.development.yaml up -d game proxy
```

For local MySQL adapter checks, set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`,
`MYSQL_PASSWORD`, and `MYSQL_DATABASE`, then run
`node scripts/selfhost/test-mysql-adapter.mjs`. Generate and review a fresh
baseline with `node scripts/selfhost/generate-mysql-baseline.mjs` only before
the baseline has been applied anywhere; changing an applied migration is
blocked.

## Release status

This branch is a deployed self-hosting implementation, **not a completed
public beta cutover**. The isolated MySQL 8.4 test has covered schema creation,
idempotent migration, password registration/login, session renewal/logout,
world and robot selection, PvE victory and single-use rewards, the main pages,
scheduled agency records, and an isolated Seasonal round rollover with archived
standings and preserved old-world saves. A trader purchase/sale and Forge
enhancement persisted with stale-revision rejection. A compressed backup was
restored into a separate test database with matching account, save, reward,
ranking, and archive counts. An agency challenge recorded its real result, and
a Raider Camp retained its claimed first stage. Two concurrent trader purchases
with one save revision deducted credits only once. Background agency ticks
advanced all six fresh Seasonal rivals, including a level-up. An equipment
drop, XP, and credits survived a container restart. The Docker health probe
now checks database and application readiness. Endowment, sockets, gems,
repair, salvage, and common crafting also persisted with Scrap deduction.
An isolated Blitz rollover archived its old world and left Eternal active.
With an explicitly boosted test-only character, a Raider Camp boss clear
persisted its occupation stage, first-clear event, daily reset time, and
re-entry lock. The normal-balance boss outcome remains a gameplay check.
The live Node 24 container runs on `webhosting-network` against MySQL 8.4;
Nginx proxies `ironclad.kingdru.cc` to the game on its internal port 8080 and
answers the LAN health route on `10.0.20.10:80`. Registration, starter robot
creation, live PvE reward claiming, a Trader purchase and sale, persistence,
and stale-revision rejection have passed. The post-shop backup restored in a
separate MySQL 8.4 container with matching key row counts. The live `.env` is
owner-readable only and is excluded from the release ZIP. On December 7,
public DNS resolvers returned NXDOMAIN for `ironclad.kingdru.cc`, while the
LAN health route returned 200. Repair and verify the public Cloudflare
DNS/Tunnel route, register and verify the owner admin account, and finish
signed-in desktop and mobile checks before calling the public beta ready.
Do not migrate Sites player records without a verified identity-preserving
import.
