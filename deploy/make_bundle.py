#!/usr/bin/env python3
"""Rebuild the CareCompass source bundle for the Vercel bootstrap deployment.

Usage (from the repo root):
    python3 deploy/make_bundle.py [--out /tmp/cc_bundle.b64]

Walks web/, skips build artefacts and secrets (.env.local, lockfile, tsbuildinfo,
next-env.d.ts, unpack.mjs), gzips a JSON map {relativePath: fileText}, base64s it,
writes the .b64 and prints the sha256 that must be pasted into
deploy/bootstrap/unpack.mjs as EXPECTED_SHA256.

Then upload:
    curl -X POST "$SUPABASE_URL/storage/v1/object/cc-deploy/carecompass-src.b64" \
      -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: text/plain" \
      -H "x-upsert: true" --data-binary @/tmp/cc_bundle.b64
"""
import argparse
import base64
import gzip
import hashlib
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web")
SKIP_DIRS = {"node_modules", ".next", ".git", "__pycache__"}
SKIP_FILES = {
    ".env.local",
    "package-lock.json",
    "tsconfig.tsbuildinfo",
    "next-env.d.ts",
    "unpack.mjs",
}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="/tmp/cc_bundle.b64")
    args = ap.parse_args()

    bundle: dict[str, str] = {}
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        for fn in sorted(filenames):
            full = os.path.join(dirpath, fn)
            rel = os.path.normpath(os.path.relpath(full, ROOT)).replace(os.sep, "/")
            if rel in SKIP_FILES:
                continue
            with open(full, "rb") as fh:
                bundle[rel] = fh.read().decode("utf-8")

    # The bundle carries the app's own package.json untouched (it has no
    # postinstall); the bootstrap's installCommand runs
    # `node unpack.mjs && npm install`.

    raw = json.dumps(bundle).encode("utf-8")
    # deterministic gzip (mtime=0) so the printed sha256 is stable across runs
    gz = gzip.compress(raw, 9, mtime=0)
    b64 = base64.b64encode(gz).decode("ascii")
    sha = hashlib.sha256(b64.encode("ascii")).hexdigest()

    with open(args.out, "w") as fh:
        fh.write(b64)

    print(f"files: {len(bundle)}")
    print(f"b64 chars: {len(b64)}")
    print(f"wrote: {args.out}")
    print(f"EXPECTED_SHA256 = {sha}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
