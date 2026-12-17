# Ironclad build retention

For server Docker image updates, use `sh godot/build-server.sh`. Retain the newest
successful `ironclad-godot-arena:latest` and one previous successful build tagged
`ironclad-godot-arena:rollback`. After a successful changed build, remove older
Ironclad arena images that are not referenced by containers. Failed or unchanged
builds must preserve the existing rollback. Do not delete database volumes, artwork,
release artifacts, other projects' images, or images referenced by containers.
