#!/bin/sh
set -eu
cd "$(dirname "$0")"
case ${1-} in client|server) ;; *) exit 2;; esac
out=build/$1
rm -rf "$out"
mkdir -p "$out"
cp -R "$1"/* "$out/"
cp -R shared "$out/"
if [ "$1" = server ] && [ "${NO_PLUGINS:-0}" = 0 ]; then
    cp -R plugins "$out/"
fi
godot --headless --path "$out" --check-only --script main.gd
