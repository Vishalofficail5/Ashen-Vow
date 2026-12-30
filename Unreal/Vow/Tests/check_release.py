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
