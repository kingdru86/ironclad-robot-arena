# Ironclad folder installation

This package is for an existing WebHostingCore stack. It uses your existing
MySQL, phpMyAdmin, and Nginx. No new Compose stack is needed. Keep the game
folder **outside the public web root** so its `.env` and database files cannot
be downloaded as web files. Example folder: `/srv/ironclad/game`.

The game is a server application. PHP and Nginx cannot execute its pages or
combat by themselves. The host or existing Node service must run **Node 24**
from the extracted folder, and WebHostingCore Nginx must proxy requests to it.

## Existing ironclad.kingdru.cc website

The `W:\ironclad\public` share contains the original test `index.html`;
Nginx now proxies the Ironclad hostname to the running game on the LAN. The
public Cloudflare hostname still requires DNS/Tunnel verification. Keep the
game server folder **beside** `public`, never inside it. A release archive
may be staged in `W:\ironclad`,
but the Node host must have a readable private path to the extracted files.
The mapped Windows drive letter is not necessarily a path inside a Linux host
or container.

The supplied WebHostingCore stack mounts `/opt/webhosting/websites` into Nginx
and publishes its port 80 at `10.0.20.10:80`. On that Docker host the private
game folder can be `/opt/webhosting/websites/ironclad/game`, corresponding to
`W:\ironclad\game` on Windows. Extract the release there, removing its one
outer archive folder:

```sh
mkdir -p /opt/webhosting/websites/ironclad/game
tar -xzf /opt/webhosting/websites/ironclad/ironclad-folder-domain-2026-12-03.tar.gz \
  -C /opt/webhosting/websites/ironclad/game --strip-components=1
```

The installed game runs in a standalone Portainer container, leaving the
existing WebHostingCore stack unchanged:

- Image: `node:24-bookworm-slim`; name: `hosting-ironclad-game`.
- Bind mount: `/opt/webhosting/websites/ironclad/game` to `/app` (read only).
- Working directory: `/app`.
- Command: `sh /app/run-container.sh`. It applies pending numbered MySQL
  migrations and then starts the game; it never reimports the baseline dump.
- Network: `webhosting-network`, shared with `hosting-nginx` and `hosting-mysql`.
- Restart policy: `unless-stopped`; do not publish game port 8080 to the Internet.

Set `MYSQL_HOST` in `.env` to the MySQL service's name on that shared Docker
network, or another address reachable from the Node container. The installed
container currently uses `IRONCLAD_AI_SCHEDULER=internal`, which advances the
agencies even when no players are online. To use the existing cron service
instead, set that value to `cron`, restart the container, and run `docker exec
hosting-ironclad-game sh /app/run-agencies.sh` every five minutes. Do not run
both schedulers. If Node 24 is installed on the host instead, run the game and
agency scripts directly from the extracted folder.

Use `.env.domain.example` instead of `.env.example` for the domain. Copy it to
`.env` in the private extracted folder. Fill in the MySQL values and two
independent random secrets. `IRONCLAD_PUBLIC_ORIGIN` must remain exactly
`https://ironclad.kingdru.cc`; do not enable `IRONCLAD_LAN_HTTP` for this
domain. Import `mysql/install-phpmyadmin.sql` into a **new empty database**
through phpMyAdmin as described below, then run `./run-ironclad.sh` under the
host's Node 24 service manager.

Adapt `nginx-folder-domain.conf.example` inside the existing WebHostingCore
Nginx service. Replace its upstream host with the Node process address that
Nginx can reach, and replace its secret with the matching value from `.env`.
Configure `set_real_ip_from` for the actual trusted Cloudflare Tunnel source
and `real_ip_header CF-Connecting-IP`; otherwise different players can appear
to come from the same proxy IP and registration may reject them. If an existing
Nginx server block already serves the test page for this hostname, change its
`location /` to the game proxy instead of adding a second conflicting block.
Test and reload Nginx only after the Node game and database health checks pass.
Leave the test page file in place until the proxy serves the game successfully.
The existing Nginx listener is published at `10.0.20.10:80`; direct LAN
health checks with the Ironclad Host header return 200. The Ironclad
route is `/opt/webhosting/core/nginx/conf.d/ironclad.conf` on the Docker host
and proxies to `hosting-ironclad-game:8080`. Keep its proxy secret matched to
the private `.env`. Do not put either file in `public`. The Cloudflare Tunnel
public hostname should target `http://10.0.20.10:80`; verify that its public
DNS record resolves before testing the HTTPS website.

## First installation on your LAN

1. Extract this package into your chosen private game folder. Keep the whole
   `dist`, `lib`, `scripts`, `mysql`, and `node_modules` directories together.
2. In phpMyAdmin, create a **new, empty** `ironclad` database using `utf8mb4`
   and a dedicated database user. Select that database, choose **Import**, and
   upload `mysql/install-phpmyadmin.sql`. A successful import creates 39 game
   tables plus `ironclad_schema_migrations`. Do not import it over an existing
   player database.
3. Copy `.env.example` to `.env` in the private game folder. Replace the
   example VLAN IPs, MySQL login, and both random secrets. Set
   `IRONCLAD_PUBLIC_ORIGIN` to the exact URL you will type on your LAN, such as
   `http://10.0.20.50:18080`. The explicit `IRONCLAD_LAN_HTTP=1` setting only
   permits this HTTP test mode for `10.0.20.0/24`; do not expose it to the
   Internet. Keep `.env` private. The example uses
   `IRONCLAD_AI_SCHEDULER=cron` so your cron job controls agency progression.
4. In the environment that has Node 24 and can reach MySQL, start the folder:

   ```sh
   cd /srv/ironclad/game
   ./run-ironclad.sh
   ```

   The game gateway listens on port **8080** and requires the private proxy
   secret. A direct request without that secret returns 403. Keep this process
   running through your existing Node service manager (or a systemd service).
5. Add `nginx-folder-lan.conf.example` to your existing WebHostingCore Nginx
   configuration. Replace the example host IP and proxy secret with the values
   in `.env`. If Nginx runs in a container, its `proxy_pass` address must be an
   address it can reach on the host/VLAN; `127.0.0.1` inside that container is
   usually the wrong host. Test the Nginx configuration and reload it.
6. From a device on your network, visit the exact URL in
   `IRONCLAD_PUBLIC_ORIGIN`, register your own account, log in, choose a world,
   and create a robot. No default admin account is created. After registering,
   find your account's `user_id` in `player_credentials` in phpMyAdmin; set
   `ADMIN_OWNER_USER_ID` to that ID in `.env` and restart the Node process.
   Self-hosted registration permits two separate accounts from one network
   address, so a development account does not prevent the KINGDRU account from
   registering. The original ChatGPT Sites deployment keeps its existing limit.

## Agency cron job

With `IRONCLAD_AI_SCHEDULER=cron`, the web process does not run its own agency
timer. Add this command to your existing cron jobs to advance the six agency
rivals every five minutes, including while no human is online:

```cron
*/5 * * * * /srv/ironclad/game/run-agencies.sh >> /var/log/ironclad-agencies.log 2>&1
```

Replace the folder path with your actual private game folder. Run
`./run-agencies.sh` once by hand after the game is installed to check database
access. The database's per-world tick lease prevents overlapping cron runs
from duplicating progression. If your cron environment cannot find `node`,
set its PATH to the Node 24 installation. Keep the cron setting in `.env` so
the built-in timer remains off.

LAN HTTP sends passwords and session cookies without transport encryption. Use
this only for private network testing. For public release, change the origin to
`https://ironclad.kingdru.cc`, remove `IRONCLAD_LAN_HTTP=1`, and use the
existing Cloudflare Tunnel and HTTPS Nginx configuration described in
`SELF-HOSTING.md` in the source repository.

## Updates and player data

For Windows drag-and-drop updates, use the runnable release ZIP and follow
`UPDATING.md`. It has the same folders as `W:\ironclad\game`: copy the ZIP's
contents over the existing files and choose Replace. It never contains `.env`
or player data. The Node container must be restarted after the copy.

The MySQL database is separate from the game folder. Before every update,
export a backup through phpMyAdmin and keep a copy outside the host. Replace
the game files with the new folder release but retain your private `.env`.
The installed Portainer container runs new numbered migrations automatically
when restarted. For a manual Node installation, run new schema migrations from
the updated folder before restarting the Node process:

```sh
node --env-file=.env scripts/selfhost/migrate.mjs
./run-ironclad.sh
```

The migration runner checks previously applied files and never replaces
existing player tables. Do **not** reimport `install-phpmyadmin.sql` for an
update. The existing ChatGPT Sites/D1 player database is separate and is not
automatically copied into this MySQL installation.
