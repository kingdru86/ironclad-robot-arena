# IRONCLAD · Foundry City

Standalone Godot 4 prototype for #79. All art is drawn from original geometric primitives. Nothing reads browser accounts, saves or deployment settings.

## 2.5D view

The native client uses a fixed-angle orthographic camera. Scroll the mouse wheel to zoom. Clicks intersect the ground plane and resolve to server tiles. The city combines painted scenery, 3D halls and animated lighting. The Wastelands use raised terrain. Characters are camera-facing pixel sprites with overhead names visible through obstacles. Movement and combat remain on the original grid.

## Local play
nFor separate computers, see [trusted LAN setup](LAN.md). Run `./package.sh` on Linux x86-64 to produce independent client and server ZIPs with a bundled Godot runtime. Set TEST_HOST to a local interface address to exercise that address in the three-pilot test.

Use Godot 4.7.2 as `godot` on PATH. From this directory run each application in its own terminal.

```sh
./build.sh server
godot --headless --path build/server
```

```sh
./build.sh client
godot --path build/client
```

These are runnable source builds. Each command replaces only its own generated project under build/. Edit source here and rebuild before opening the generated project in Godot. Set PORT on both processes to override UDP 7400. Use a trusted local network only. Native server listens on all interfaces.

## Two-client walkthrough

1. Start a second client with the same command. Use localhost, different pilot IDs (e.g. Scout and Miner) and Robot 01. First use claims both slots on that device. Check both named robots at the city spawn.
2. Walk onto the green cross beside Repair to restore HP. Follow the cyan arrows to the gate. Click a floor tile or use WASD along diamond axes. Verify movement on both screens and try walking through a raised block. Click the blue gate down and right of spawn and press E when standing on it. Repeat with the second client.
3. Wait for the red Raider, hold Space when adjacent and tap F by the gold drop. Check that only the collector gains one scrap. Let another Raider drain a pilot's HP and verify the city reboot after three seconds.
4. Close clients, restart the server with the same storage, then reenter the same pilot and slot. Verify location, health and inventory. Robot 02 has separate progress.

Run `./tests/run.sh` on Linux with GNU timeout. It uses isolated temporary homes and UDP 17400, exercises modules and respawn, drives two headless clients through login, movement, combat and salvage, restarts the server and checks persistence and ownership rejection. It replaces generated projects. Rebuild for play afterward.

## Storage and hosting

The local device key in client user://device.key is the sole login credential. Losing it loses access. ENet traffic is unencrypted. This test login needs replacement before public access. The platform adapter reserves identity, game/server selection and messenger hooks.

One server process owns a small JSON database at DATA_DIR/pilots.json (default server user://). Writes replace the file via a temporary sibling. Back up the directory with the server stopped. No concurrent writers, horizontal scaling or durable world drops. Enemy and drop state resets on restart.

For an x86-64 Linux VM on Proxmox with Docker Compose, stage the official unpacked Godot 4.7.2 stable Linux x86_64 executable. The Dockerfile verifies its digest.

```sh
mkdir -p build
cp "$(command -v godot)" build/godot
docker compose config -q
sh build-server.sh
```

After deployment approval, `docker compose up -d` starts the independent service. Set BIND_IP to a private host address for LAN access (defaults to loopback) and PORT for both host and container. Restrict UDP by firewall. Keep the pilots volume mounted at /data across upgrades.

`build-server.sh` keeps the current image and one previous successful image tagged
`ironclad-godot-arena:rollback`; older unused arena images are removed. A failed or
unchanged build does not replace the rollback. To use the retained previous image,
set `IRONCLAD_IMAGE_TAG=rollback` with Compose `up --no-build` in an approved deployment.
No rollback image exists until two successful distinct builds have been retained.

For persistent server account storage, see the [MySQL adapter](server/storage/mysql/README.md)
and the [authentication acceptance status](server/AUTH_STATUS.md).

See [module authoring](MODULES.md) and [wire protocol](PROTOCOL.md).

## Foundry City clock

One in-game day lasts 24 real minutes. The server derives the 24-hour HUD clock from Unix time, so reconnects and restarts keep the same cycle. Sunrise is at 06:00 and sunset at 18:00. The lighting is cosmetic and confined to the city and both bridge districts.

## Foundry workshops

Click the Smelter, Forge or Assembly building to walk to its gold-bordered entrance and read about its role. These workshops are landmarks. They do not consume scrap or produce items. Characters saved inside new footprints resume at the corresponding entrance. Update clients and server together so their city maps agree.

The Guild Hall, Archive, Market and Inn reserve four sites for future activities. Click a building to visit its entrance. These sites currently show local information only. See [module authoring](MODULES.md) for stable plot IDs and server arrival events.

## Android test build

Install the Godot 4.7.2 standard export templates and configure the Java SDK, Android SDK and local debug keystore in Godot editor settings. Run `./android.sh` to produce `build/Ironclad.apk`. Keep the keystore private and reuse it for in-place upgrades. The Android preset targets ARM64 and ARMv7. See [LAN setup](LAN.md) for connection instructions. Preview the controls with `godot --path build/client -- --touch`.

## Crossings

From Foundry City, click or tap the upper-left bridge to enter Blossom Gardens or the upper-right bridge to visit Lantern Wharf. The destination label works too. Keyboard users can walk to the last plank. Both districts are peaceful and have a return bridge marked Foundry City. The blue Wastelands gate still uses E or Travel. Update the server and all clients together for protocol v4. Keep the original server data directory or volume.

## Outdoor maps

The Wastelands, Blossom Gardens and Lantern Wharf each cover 512 × 512 tiles (0–511 per axis). Foundry City spans 64 × 64 tiles with the original 16 × 16 plaza district at its center. City routes provides automatic walking to the plaza, gate and bridges. The server translates legacy city saves on login. Outdoor saves keep their coordinates. Beyond the starting areas, deterministic terrain provides rocky outcrops, garden beds and waterways. These are exploration areas with no new quests or enemy camps.

Outside town the HUD shows your coordinates. Use Walk to gate or Walk to bridge to follow a server-calculated path back. A fresh movement command changes your destination. Use Travel on the Wastelands gate. Bridges still transfer automatically.

The client streams at most 25 nearby 12 × 12 terrain chunks, with fixed gateway artwork separate. The server uses a full navigation grid per zone and reuses each route while walking. Run tests/run.sh for collision, boundary, corner reachability and gameplay checks.
