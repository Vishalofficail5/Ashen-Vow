"""Check the exact source files the runner will submit, without a login."""
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Tools"))
import strata

files = {row["path"]: row["content"] for row in strata.files()}
desc = json.loads(files["Vow.uproject"])
assert desc["EngineAssociation"] == "5.8" and desc["Modules"][0]["Name"] == "Vow"
assert "GlobalDefaultGameMode=/Script/Vow.VowMode" in files["Config/DefaultEngine.ini"]
for target in ("Vow", "VowEditor"):
    assert f"Source/{target}.Target.cs" in files
for name, content in files.items():
    assert not name.startswith(("Tools", "Tests", ".git"))
    assert "STRATA_EMAIL" not in content
    if name.endswith((".cpp", ".h")):
        assert content.count("{") == content.count("}"), name
        assert content.count("(") == content.count(")"), name
print(f"Vow UE5.8 manifest validated, {len(files)} files. Engine compilation requires Strata.")

# Exercise sign-in, empty-project guard and verification polling offline.
from unittest.mock import patch
from contextlib import redirect_stdout
import io

def trial(occupied):
    pushed = []
    def fake(route, body=None, token=None):
        if route == "auth/email/start":
            assert body["agent"]["repos"] == ["vow"]
            assert body["agent"]["caps"] == ["read", "push"]
            return 200, {"authId": "sample"}
        if route == "auth/email/poll":
            return 200, {"agentToken": "not-a-credential"}
        assert token == "not-a-credential"
        if route.endswith("/tree"):
            return 200, {"head": "existing" if occupied else None, "entries": []}
        if route.endswith("/edit"):
            pushed.append(body)
            return 200, {"commit": "abc123"}
        if "pipeline?" in route:
            return 200, {"jobs": [{"kind": "verify", "state": "done", "verdict": 0}]}
        return 200, {}
    capture = io.StringIO()
    with patch.dict(strata.os.environ, {"STRATA_EMAIL":"example@example.invalid"}), \
            patch.object(strata, "call", fake), patch.object(strata.time, "sleep"), redirect_stdout(capture):
        try:
            strata.ship()
            assert not occupied
        except SystemExit as stop:
            assert occupied and "already contains source" in str(stop)
    assert len(pushed) == (0 if occupied else 1)
    assert "example.invalid" not in capture.getvalue() and "not-a-credential" not in capture.getvalue()

trial(False)
trial(True)
print("Mock Strata checks passed, including refusal to overwrite a populated project.")
