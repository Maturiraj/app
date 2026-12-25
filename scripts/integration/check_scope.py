"""Fail when a module commit range touches files that belong to another module.

Run inside a module repository:
  python check_scope.py --manifest ownership.json --module skripte --base origin/main
"""

import argparse
import json
from pathlib import Path
import subprocess
import sys

from compose import find_owner, map_owners, map_prefixes, parse_json

# Repository housekeeping that is never imported into app.
HOUSEKEEPING = ("README.md", "AGENTS.md", "CLAUDE.md", ".gitignore", ".rgignore", ".github/", ".claude/")


def violations(manifest, module, paths):
    ownership, prefixes = map_owners(manifest), map_prefixes(manifest)
    if module not in ownership:
        raise ValueError(f"Unknown module: {module}")
    desc = manifest["owners"][module]
    local = desc["localOnly"]
    # A module without app files (agent-ops) may hold any path nobody else owns.
    standalone = not (desc["identityPaths"] or desc["mappings"] or desc["prefixes"])
    result = []
    for path in paths:
        if path in local or any(path == h or (h.endswith("/") and path.startswith(h)) for h in HOUSEKEEPING):
            continue
        owner = find_owner(path, ownership, prefixes)
        if owner != module and not (standalone and owner is None):
            result.append((path, owner))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--module", required=True)
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", default="HEAD")
    args = parser.parse_args()
    # --no-renames reports both the old and the new path of a moved file.
    out = subprocess.run(["git", "diff", "--name-only", "--no-renames", "-z", f"{args.base}...{args.head}"],
                         check=True, stdout=subprocess.PIPE).stdout
    paths = [p for p in out.decode("utf-8").split("\0") if p]
    found = violations(parse_json(args.manifest.read_bytes()), args.module, paths)
    for path, owner in found:
        where = f"make this change in Maturiraj/{owner}" if owner else "no owner; register it in app/integration/ownership.json"
        print(f"{path}: {where}")
    if found:
        sys.exit(1)
    print(f"OK: {len(paths)} changed files belong to {args.module}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError, json.JSONDecodeError) as error:
        sys.exit(f"check_scope: {error}")
