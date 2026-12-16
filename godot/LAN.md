# Play together on a trusted private LAN

1. One person runs the server and keeps it open. On Linux x86-64 extract the server ZIP and run `sh start.sh`. To use your own Godot 4.7.2 installation on another platform run `godot --headless --path server` from the extracted directory.
2. Share the server computer's private LAN address and UDP port (default 7400) with players. The console lists possible IPv4 addresses. Choose the address for the shared Wi-Fi or Ethernet network. Allow that UDP port on the private network only. Avoid guest networks with device isolation.
3. Each player extracts their own client ZIP. Run `sh start.sh` on Linux x86-64 or open client/project.godot in Godot 4.7.2 and press F5. The host can run the client on the server computer too.
4. Enter the same server address and port on each client. Only the host can use 127.0.0.1. Choose distinct pilot IDs and select Enter world. New characters arrive near the Foundry plaza. Returning characters resume in their saved area.
5. Hold Tab for pilots in your area. Use Esc to return to the join screen. Rejoin with the same device, ID and slot. Keep the user data directory intact. Each device creates its own private key on first use.

This prototype uses unencrypted ENet and a local device credential. Join only a trusted server. Never expose the service to the internet or forward ports. The server supports 32 connections. Hosting in Docker requires setting BIND_IP to the private host address instead of the loopback default.

## Android client

Install the debug APK on an ARM Android phone (Android 7 or later, OpenGL ES 3). Connect to the same private LAN as the host. Enter the computer's LAN IP, UDP port and a fresh pilot ID. A pilot registered on another device cannot be claimed by the phone. Removing the app or clearing its data removes its local device key.

Play in landscape. Tap a tile or building to walk. Tap Travel while standing on the gate, hold Strike near a Raider, then tap Collect. Use + and − to zoom, Pilots to toggle the area roster and Leave to disconnect. This client requires a running server.
