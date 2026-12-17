# Client content updates

The Godot client checks `update.json` on startup (and from Settings). Publish a
new Godot resource pack (`.pck`; a resource-pack-compatible ZIP also works) and
replace the manifest values:

- `version`: increasing semantic version, for example `0.1.1`.
- `content_url`: HTTPS URL to the package, normally a GitHub Release asset.
- `sha256`: lowercase SHA-256 digest of the exact package bytes.

The client downloads the package to `user://updates`, verifies the digest,
loads it with `ProjectSettings.load_resource_pack`, and reloads the scene. A
failed request or verification never blocks offline play. APK/executable
updates remain Android installer updates and are not silently installed.
