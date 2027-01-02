"""Cross-check migration rows against application ownership and release locks."""
from pathlib import Path
import json
import re

base = Path(__file__).resolve().parent
owners = json.loads((base.parent / 'ownership.json').read_text())['owners']
locks = json.loads((base.parent / 'modules.lock.json').read_text())['modules']
rows = re.findall(r'^\| ([1-5]) \| ([a-z0-9-]+) \|', (base / 'README.md').read_text(), re.M)
names = [name for _, name in rows]
if len(names) != len(set(names)) or set(names) != set(owners) or set(names) != set(locks):
    raise SystemExit(f'Plan/owners mismatch: {set(names)^set(owners)}, plan/locks mismatch: {set(names)^set(locks)}. Check duplicates.')
for wave, name in rows:
    rev = locks[name]['baseCommit']
    if not re.fullmatch('[a-f0-9]{40}', rev):
        raise SystemExit(f'Bad revision for {name}')
    print(wave, name, rev, len(owners[name]['identityPaths']), len(locks[name]['pathCommits']))
