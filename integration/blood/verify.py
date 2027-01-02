"""Run module checks from an assembled checkout, never from a developer's adjacent repos."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import os
import subprocess

ROOT = Path(__file__).resolve().parents[2]


def check_module(item):
    module, script = item
    print(f'Checking {module}', flush=True)
    env = {**os.environ, 'SUBJECT_CATEGORIES_JS': str(ROOT/'lib/data/subjectCategories.js')}
    subprocess.run(['bash',script], cwd=ROOT, env=env, check=True, timeout=180)


def main():
    owners = json.loads((ROOT/'integration/ownership.json').read_text())['owners']
    tasks = []
    for name, owner in owners.items():
        if name in ('agent-ops','app'):
            continue  # Standalone tooling and app flags have their own checks.
        scripts = [s for s in owner['identityPaths'] if s.endswith('/blood/run.sh')]
        if len(scripts) != 1 or not (ROOT/scripts[0]).is_file():
            raise SystemExit(f'{name}: expected one test runner. Run node scripts/integration/sastavi.mjs first.')
        tasks.append((name, scripts[0]))
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(check_module,tasks))
    print(f'OK: {len(tasks)} modules', flush=True)


if __name__ == '__main__':
    main()
