"""Submit the isolated UE project to Strata from a disposable GitHub runner."""
import json
import os
import re
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

API = "https://strata-api.simplystream.com/v1/"
VOW = "repos/vow/"
ROOT = Path(__file__).resolve().parents[1]


def call(route, body=None, token=None):
    headers = {"Accept": "application/json", "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    payload = json.dumps(body).encode() if body is not None else None
    request = Request(API + route, data=payload, headers=headers)
    try:
        with urlopen(request, timeout=60) as response:
            return response.status, json.loads(response.read() or b"{}")
    except HTTPError as error:
        if error.code == 429:
            info = json.loads(error.read())
            print("Capacity limit", info.get("reason"), "retry seconds", info.get("retryAfterSeconds"))
        raise SystemExit(f"Strata {route.split('?')[0]} returned HTTP {error.code}") from None


def connect():
    address = os.environ.pop("STRATA_EMAIL", "").strip()
    if not address:
        raise SystemExit("STRATA_EMAIL is missing. No sign-in or deployment attempted.")
    agent = {"name": "Vow GitHub build", "repos": ["vow"], "caps": ["read", "push"], "provision": True}
    _, data = call("auth/email/start", {"email": address, "agent": agent})
    print("Approve the Vow build email from Strata now.", flush=True)
    for _ in range(200):
        time.sleep(3)
        status, reply = call("auth/email/poll", {"email": address, "authId": data["authId"]})
        if status == 202:
            continue
        if status == 200 and reply.get("agentToken"):
            return reply["agentToken"]
        break
    raise SystemExit("The Vow grant was not approved in time.")


def links(data):
    for name, value in (data.get("links") or {}).items():
        if not isinstance(value, str) or not value.startswith("https://"):
            continue
        url = urlsplit(value)
        if url.username or url.password or url.query or url.fragment or "@" in value:
            continue
        if not (url.hostname or "").endswith((".simplystream.com", ".simplystream.dev", ".stratavcs.com")):
            continue
        if re.fullmatch(r"[a-zA-Z0-9_-]+", name):
            print("Strata link", name, value)


def files():
    paths = [ROOT / "Vow.uproject"]
    for folder in ("Config", "Source"):
        paths.extend(sorted(p for p in (ROOT / folder).rglob("*") if p.is_file()))
    assert all(p.suffix in (".uproject", ".ini", ".cpp", ".h", ".cs")
               and not p.is_symlink() and p.resolve().is_relative_to(ROOT) for p in paths)
    assert len(paths) <= 100 and sum(p.stat().st_size for p in paths) < 16777216
    return [{"path": p.relative_to(ROOT).as_posix(), "content": p.read_text()} for p in paths]


def ship():
    edits = files()
    token = connect()
    def get(route):
        return call(route, token=token)[1]

    info = get(VOW + "onboard")
    links(info)
    tree = get(VOW + "tree")
    head = tree.get("head") or tree.get("commit")
    if not any(k in tree for k in ("files", "entries", "paths", "children")):
        raise SystemExit("Could not confirm that the repository is empty. No files sent.")
    if head or any(tree.get(k) for k in ("files", "entries", "paths", "children")):
        raise SystemExit("Vow already contains source. Review its head before replacing files.")
    queue = get("queue")
    if queue.get("blocked"):
        raise SystemExit("Strata is at capacity. No build submitted.")
    print("Submitting", len(edits), "UE5 files to the empty Vow project.", flush=True)
    _, result = call(VOW + "edit", {"expectedHead": head, "edits": edits,
                                    "message": "Build Cinderfall through Grib"}, token)
    if result.get("buildDeferred") or result.get("cookSkipped"):
        raise SystemExit("Source stored. Strata deferred the build.")
    commit = result.get("commit") or result.get("head") or result.get("hash")
    if isinstance(commit, dict):
        commit = commit.get("hash") or commit.get("id")
    if not isinstance(commit, str) or not re.fullmatch("[a-zA-Z0-9_-]+", commit):
        raise SystemExit("Strata accepted the edit but returned no readable commit identifier.")
    print("Strata commit", commit, flush=True)
    for _ in range(240):
        time.sleep(15)
        pipeline = get(VOW + "pipeline?commit=" + commit)
        rows = pipeline.get("jobs", [])
        if isinstance(rows, dict):
            rows = list(rows.values())
        if not isinstance(rows, list):
            raise SystemExit("Unknown pipeline response.")
        summary = [(j.get("kind"), j.get("state") or j.get("status"), j.get("verdict"))
                   for j in rows if isinstance(j, dict)]
        eta = (pipeline.get("queue") or {}).get("eta")
        print("Pipeline", summary, "ETA", eta, flush=True)
        if any(state == "failed" and str(verdict) != "2" for _, state, verdict in summary):
            raise SystemExit("Strata reported a failed step. Inspect its build page.")
        verified = [str(v) for kind, state, v in summary if kind == "verify" and state == "done"]
        if verified and all(v == "0" for v in verified) and all(s == "done" for _, s, _ in summary):
            links(get(VOW + "latest"))
            return
    raise SystemExit("Verification still pending. Check the Vow project before any new submission.")


if __name__ == "__main__":
    ship()
