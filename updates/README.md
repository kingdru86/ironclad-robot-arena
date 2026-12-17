# Client content updates

The Godot client checks the rolling `development-latest` GitHub Release
manifest on startup (and from Settings). Every push to
`development/godot-core` runs `.github/workflows/content-update.yml`, exports a
resource pack, calculates its digest, and replaces that rolling release. The
client then downloads it on the next reload without an APK reinstall.

For manual publishing, use a Godot resource pack (`.pck`; a
resource-pack-compatible ZIP also works) and replace the manifest values:

- `version`: increasing semantic version, for example `0.1.1`.
- `content_url`: HTTPS URL to the package, normally a GitHub Release asset.
- `sha256`: lowercase SHA-256 digest of the exact package bytes.

Debug/editor builds also accept an empty `sha256`, which is useful while
iterating on a private development branch. Release exports never do: they
require a digest before applying a package.

The client downloads the package to `user://updates`, verifies the digest,
loads it with `ProjectSettings.load_resource_pack`, and reloads the scene. A
failed request or verification never blocks offline play. APK/executable
updates remain Android installer updates and are not silently installed.
