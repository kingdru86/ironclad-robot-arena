# Ironclad New World module boundaries

The free core owns the application lifecycle, scene transitions, server contract,
player identity, world/session state, save schema, and plugin registry.

Optional modules must communicate through stable interfaces rather than reaching
into another module's scene tree. This keeps commercial packs replaceable and
allows the core client to remain usable without them.

## Extension points

- `ui_theme`: title, login, character, HUD, inventory, and social presentation
- `world_generator`: seeded environment templates and points of interest
- `enemy_pack`: enemy definitions, behaviors, and loot references
- `profession_pack`: skills, recipes, stations, and resource tables
- `content_pack`: maps, dungeons, quests, and seasonal events
- `cosmetic_pack`: character looks, pets, mounts, and effects
- `social_provider`: friends, parties, guilds, and chat integrations

Each plugin should expose metadata, a version, required core API version, and
an install-safe registration function. The core must continue to boot when an
optional plugin is missing.

## Module manager contract

`scripts/module_manager.gd` owns manifest discovery, core API compatibility,
dependency ordering, enable/disable state, lifecycle callbacks and module
events. Manifests live under `modules/<module-id>/manifest.json` and declare
their version, dependencies, capabilities, entrypoints and migration namespace.
The event bus publishes lifecycle events without modules reaching into another
module's scene tree. Run `godot --headless --path . --script
tests/module_manager_test.gd` to exercise the dependency and disable contract.

Keep proprietary assets and premium logic outside the free core repository.
