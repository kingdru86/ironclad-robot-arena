#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export HOME=$(mktemp -d)
mkdir "$HOME/scout" "$HOME/miner"
export PORT=${PORT:-17400}
server=""
cleanup() {
    if [ -n "$server" ]; then kill "$server" || true; wait "$server" || true; fi
    rm -rf "$HOME"
}
trap cleanup EXIT
./build.sh server
./build.sh client
cp tests/unit.gd build/server/
timeout 10 godot --headless --path build/server --script unit.gd
cp tests/probe.gd build/client/
start() {
    godot --headless --path build/server &
    server=$!
    sleep 1
}
probe() {
    HOME="$HOME/$(if [ "$1" = observer ] || [ "$1" = denied ]; then echo scout; else echo miner; fi)" MODE=$1 timeout 30 godot --headless --path build/client --script probe.gd
}
start
probe observer &
observer=$!
probe miner
wait "$observer"
kill "$server"
wait "$server" || true
start
probe reload
probe denied
