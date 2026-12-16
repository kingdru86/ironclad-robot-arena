#!/bin/sh
set -eu
cd "$(dirname "$0")"
test "$(uname -sm)" = "Linux x86_64"
./build.sh client
./build.sh server
export NOTICE_PATH="$PWD/build/GODOT-LICENSES.txt"
godot --headless --path build/client --script "$PWD/notices.gd"
cp "$(command -v godot)" build/godot
cp LAN.md build/
cd build
for app in client server; do
    args=""
    if [ "$app" = server ]; then args="--headless"; fi
    cat > start.sh <<SCRIPT
#!/bin/sh
set -eu
cd "\$(dirname "\$0")"
exec ./godot $args --path "$app" "\$@"
SCRIPT
    chmod +x start.sh godot
    zip -q -r -FS "ironclad-$app.zip" godot GODOT-LICENSES.txt LAN.md start.sh "$app" -x '*/.godot/*'
    zip -q -r -FS "ironclad-$app-project.zip" LAN.md "$app" -x '*/.godot/*'
done
