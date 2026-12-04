# Drag-and-drop game updates

Every runnable release ZIP contains the same folder layout as the installed
`game` folder. Extract the ZIP, open the extracted folder, and copy **its
contents** into `W:\ironclad\game`. Choose **Replace the files in the
destination** when Windows asks. Do not copy the ZIP or a version-named outer
folder into `game`.

The release contains examples such as `.env.domain.example`, but it never
contains your private `.env`. Keep that file and the MySQL database between
updates. Existing character saves, equipment, and accounts live in MySQL; a
file copy does not reset them.

Before replacing files, export a MySQL backup in phpMyAdmin. If the new release
contains a new numbered SQL file in `mysql`, run the included migration command
once after copying files and before restarting the game. This is the only step
that file replacement cannot perform:

```sh
cd /app
node --env-file=.env scripts/selfhost/migrate.mjs
```

With a Portainer container, run that command in its console. Restart the game
container after the copy and migration, then check its logs and the login page.
Do not reimport `mysql/install-phpmyadmin.sql` on an existing database.

New releases must keep the same relative filenames and include any new files
needed by the app. They must not bundle `.env`, database dumps, or player data.
