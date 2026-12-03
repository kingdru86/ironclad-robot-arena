# Ironclad folder installation

This package is for an existing WebHostingCore stack. It uses your existing
MySQL, phpMyAdmin, and Nginx. No new Compose stack is needed. Keep the game
folder **outside the public web root** so its `.env` and database files cannot
be downloaded as web files. Example folder: `/srv/ironclad/game`.

The game is a server application. PHP and Nginx cannot execute its pages or
combat by themselves. The host or existing Node service must run **Node 24**
from the extracted folder, and WebHostingCore Nginx must proxy requests to it.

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

The MySQL database is separate from the game folder. Before every update,
export a backup through phpMyAdmin and keep a copy outside the host. Replace
the game files with the new folder release but retain your private `.env`.
Run new schema migrations from the updated folder, then restart the Node
process:

```sh
node --env-file=.env scripts/selfhost/migrate.mjs
./run-ironclad.sh
```

The migration runner checks previously applied files and never replaces
existing player tables. Do **not** reimport `install-phpmyadmin.sql` for an
update. The existing ChatGPT Sites/D1 player database is separate and is not
automatically copied into this MySQL installation.
