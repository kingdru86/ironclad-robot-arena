# Server modules

Place a trusted standalone RefCounted script in plugins/. The server discovers every .gd file there before accepting connections. Use a unique string id, an array named requires containing other module IDs and start(bus) and stop(bus) methods. Look up dependencies through bus.registry. Duplicate IDs, missing dependencies and cycles abort startup. Dependencies start first and stop last.

See [ledger](plugins/ledger.gd). Subscribe to bus.event in start and disconnect in stop. The salvage event carries the collecting pilot's public character tag after a pickup. Callbacks run synchronously on the simulation thread. Keep them short and avoid sensitive data. Plugins have full process privileges.

Run `NO_PLUGINS=1 ./build.sh server` to omit all plugins. Rebuild normally to restore the console ledger. Both builds use identical client code.
