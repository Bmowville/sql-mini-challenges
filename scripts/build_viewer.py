"""Keep the static site in sync with the SQL that runs in CI."""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
target = root / "docs" / "problems.json"
bundle = {}
for folder in sorted((root / "challenges").glob("[0-9]*")):
    def read(file):
        return (folder / file).read_text(encoding="utf-8").strip()

    prompt = re.sub(r"^# [^\n]+", "", read("README.md")).strip()
    prompt = re.split(r"(?m)^## |^\x60{3}|^Run ?[:(]|^Files:", prompt)[0].strip()
    prompt = re.sub(r"^Goal:\s*", "", prompt.replace("**", "").replace(chr(96), ""))
    if not prompt:
        raise ValueError(f"{folder.name} is missing a question")
    bundle[folder.name] = {
        "question": prompt[0].upper() + prompt[1:],
        "tables": read("schema.sql"),
        "query": read("solution.sql"),
        "expected": json.loads(read("expected.json"))["result_sets"],
    }

output = json.dumps(bundle, ensure_ascii=False, indent=2) + "\n"
if "--check" in sys.argv:
    if target.read_text(encoding="utf-8") != output:
        raise SystemExit("Run python scripts/build_viewer.py after editing a challenge.")
else:
    target.write_text(output, encoding="utf-8", newline="\n")
print(f"{len(bundle)} browser challenges ready")
