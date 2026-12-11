#!/usr/bin/env python3
"""Call the ChatGPT-hosted agency tick using a private, timestamped HMAC."""

import argparse
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.request

PATH = "/api/internal/agency-tick"
DEFAULT_ORIGIN = "https://ironclad-robot-arena.drewpeters1986.chatgpt.site"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--secret-file", required=True)
    parser.add_argument("--origin", default=DEFAULT_ORIGIN)
    args = parser.parse_args()
    if not args.origin.startswith("https://") or args.origin.endswith("/"):
        parser.error("origin must be an HTTPS origin without a trailing slash")
    file_stat = os.stat(args.secret_file)
    if file_stat.st_mode & 0o077:
        parser.error("secret file must not be readable by group or other users")
    with open(args.secret_file, "r", encoding="ascii") as source:
        secret = source.read().strip()
    if len(secret) != 64 or any(letter not in "0123456789abcdefABCDEF" for letter in secret):
        parser.error("secret file must contain exactly 64 hexadecimal characters")
    stamp = str(int(time.time() * 1000))
    signed = f"POST\n{PATH}\n{stamp}".encode("ascii")
    signature = hmac.new(secret.encode("ascii"), signed, hashlib.sha256).hexdigest()
    request = urllib.request.Request(
        args.origin + PATH,
        data=b"",
        headers={"X-Ironclad-Agency-Timestamp": stamp,
                 "X-Ironclad-Agency-Signature": signature,
                 "Content-Type": "application/octet-stream"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=40) as response:
            payload = json.load(response)
            if response.status != 200 or not isinstance(payload.get("actions"), int):
                raise RuntimeError("agency endpoint returned an unexpected result")
            print(f"agency tick: {payload['actions']} actions across {payload.get('worlds', '?')} worlds")
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"agency endpoint returned HTTP {error.code}") from None


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"agency cron failed: {error}", file=sys.stderr)
        sys.exit(1)
