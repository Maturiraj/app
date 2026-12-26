"""Priprema izdanja u čistom klonu i provjera prije pomaka main grane."""
import argparse
import json
import re
import subprocess
from pathlib import Path

REPO = "Maturiraj/app"
REPO_ID = 1207340275
OWNER_ID = 236231695
PREFIX = "chore/izdanje-"
FIRST = "chore/automatsko-izdanje"
FILES = ["integration/modules.lock.json", "integration/ownership.json"]


def run(*args):
    return subprocess.check_output(args, text=True).strip()


def api(path, *args):
    return json.loads(run("gh", "api", f"repos/{REPO}/{path}", *args))


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def prepare():
    base = api("git/ref/heads/main")["object"]["sha"]
    require(run("git", "rev-parse", "HEAD") == base and not run("git", "status", "--porcelain"),
            "Potreban je čist privremeni klon s aktualnog main.")
    require(run("git", "remote", "get-url", "origin").removesuffix(".git") ==
            "https://github.com/" + REPO, "Pogrešan origin.")
    lock = json.loads(Path(FILES[0]).read_text())
    changes = {}
    for name, old in lock["modules"].items():
        if name in ("app", "agent-ops"):
            continue
        require(re.fullmatch(r"[a-z0-9-]+", name), "Nepoznat naziv modula.")
        sha = run("git", "ls-remote", "--exit-code", f"https://github.com/Maturiraj/{name}.git",
                  "refs/heads/main").split()[0]
        if sha != old["baseCommit"]:
            changes[name] = (old["baseCommit"], sha)
    if not changes:
        print("Nema novih verzija.")
        return
    args = [part for name, (_, sha) in changes.items() for part in ("--zakljucaj", f"{name}={sha}")]
    tool = ["node", "scripts/integration/sastavi.mjs"]
    subprocess.run([*tool, *args], check=True)
    subprocess.run([*tool, "--provjeri"], check=True)
    branch = PREFIX + base[:10] + "-" + run("git", "hash-object", FILES[0])[:12]
    existing = api(f"pulls?state=all&base=main&head=Maturiraj:{branch}")
    if existing:
        print(existing[0]["state"], existing[0]["html_url"])
        return
    pending = api("pulls?state=open&base=main&per_page=100")
    require(len(pending) < 100 and not any(p["head"]["ref"].startswith((PREFIX, FIRST))
            for p in pending), "Prethodno izdanje još je otvoreno.")
    run("git", "switch", "-c", branch)
    run("git", "add", "--", *FILES)
    run("git", "-c", "user.name=Maturiraj", "-c", "user.email=236231695+danielrisavi77-create@users.noreply.github.com", "commit", "-m", "chore: zajedničko izdanje modula", "--", *FILES)
    sha = run("git", "rev-parse", "HEAD")
    body = "\n".join(f"- [{n}](https://github.com/Maturiraj/{n}/compare/{a}...{b}) {a[:7]} → {b[:7]}"
                     for n, (a, b) in changes.items())
    body += f"\n\nNakon zelenih provjera vlasnik može odobriti objavu novim komentarom\n\n`ODOBRAVAM {sha}`"
    run("git", "push", "origin", f"HEAD:refs/heads/{branch}")
    print(run("gh", "pr", "create", "--repo", REPO, "--head", branch, "--base", "main",
              "--title", f"Zajedničko izdanje ({len(changes)} modula)", "--body", body))


def approved(comments, sha, finished):
    decisions = [c for c in comments if c["user"]["id"] == OWNER_ID and
                 c["body"].strip() in (f"ODOBRAVAM {sha}", "STOP")]
    if not decisions:
        return False
    last = max(decisions, key=lambda c: c["id"])
    return (last["body"].strip() == f"ODOBRAVAM {sha}" and
            last["created_at"] == last["updated_at"] and last["created_at"] > finished)


def gate(number, sha, publish):
    require(re.fullmatch("[0-9a-f]{40}", sha), "Potreban je puni SHA.")
    pr = api(f"pulls/{number}")
    branch = pr["head"]["ref"]
    require(pr["base"]["ref"] == "main" and pr["head"]["repo"]["id"] == REPO_ID
            and pr["head"]["sha"] == sha and pr["state"] == "open" and not pr["draft"]
            and pr["mergeable"] is True and pr["mergeable_state"] == "clean"
            and pr["commits"] == (2 if branch == FIRST else 1), "PR nije spreman ili se promijenio.")
    base = api("git/ref/heads/main")["object"]["sha"]
    parents = [p["sha"] for p in api(f"git/commits/{sha}")["parents"]]
    if branch == FIRST:
        require(number == 38 and parents == ["cb5897dffa6388a44e18f087ecd8a466241fc3d7"],
                "Nepoznato prvo izdanje.")
        parents = [p["sha"] for p in api(f"git/commits/{parents[0]}")["parents"]]
    require(parents == [base],
            "Main je promijenjen. Pripremi novo izdanje i ponovno odobri.")
    if branch != FIRST:
        files = api(f"pulls/{number}/files")
        require(branch.startswith(PREFIX + base[:10] + "-") and 0 < pr["changed_files"] == len(files)
                and all(f["filename"] in FILES and f["status"] == "modified" for f in files),
                "Neočekivane izmjene.")
    runs = api(f"actions/workflows/integration.yml/runs?event=pull_request&head_sha={sha}")["workflow_runs"]
    runs = [r for r in runs if r["head_branch"] == branch and r["head_repository"]["id"] == REPO_ID]
    require(runs and runs[0]["conclusion"] == "success" and runs[0]["status"] == "completed",
            "Sastav modula nije prošao.")
    jobs = api(f"actions/runs/{runs[0]['id']}/jobs")["jobs"]
    require(any(j["name"] == "verify" and j["conclusion"] == "success" for j in jobs),
            "Nedostaje provjera verify.")
    checks = api(f"commits/{sha}/check-runs?per_page=100")
    statuses = api(f"commits/{sha}/status")
    require(len(checks["check_runs"]) == checks["total_count"]
            and all(c["conclusion"] in ("success", "skipped", "neutral") for c in checks["check_runs"])
            and (not statuses["total_count"] or statuses["state"] == "success"),
            "Provjere nisu završile uspješno.")
    comments = []
    page = 1
    while True:
        batch = api(f"issues/{number}/comments?per_page=100&page={page}")
        comments.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    require(approved(comments, sha, runs[0]["updated_at"]),
            f"Čekam novi komentar vlasnika nakon provjera: ODOBRAVAM {sha}")
    if publish:
        # Samo fast-forward. GitHub odbija upis ako je main u međuvremenu napredovao.
        require(api(f"pulls/{number}")["head"]["sha"] == sha, "PR se promijenio.")
        result = api("git/refs/heads/main", "-X", "PATCH", "-f", f"sha={sha}", "-F", "force=false")
        require(result["object"]["sha"] == sha, "Provjeri main.")
    print("SPOJENO" if publish else "ODOBRENO", sha)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pr", type=int)
    parser.add_argument("--sha")
    parser.add_argument("--spoji", action="store_true")
    args = parser.parse_args()
    if args.pr and args.sha:
        gate(args.pr, args.sha, args.spoji)
    elif not any(vars(args).values()):
        prepare()
    else:
        parser.error("Za provjeru izdanja navedi --pr i --sha.")
