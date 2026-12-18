"""Check the 41 source records offline. Optional --upstream-dir holds GLBs by SHA-256."""
import argparse
import csv
import hashlib
import json
import re
from pathlib import Path


def parse(data):
    assert data[:4] == b"glTF" and len(data) == int.from_bytes(data[8:12], "little")
    end = 20 + int.from_bytes(data[12:16], "little")
    return json.loads(data[20:end]), memoryview(data)[end + 8:]


def non_images(data):
    doc, binary = parse(data)
    excluded = {im.get("bufferView") for im in doc.get("images", [])}
    result = []
    for i, view in enumerate(doc["bufferViews"]):
        if i in excluded:
            continue
        start = view.get("byteOffset", 0)
        end = start + view["byteLength"]
        assert 0 <= start < end <= len(binary)
        result.append(hashlib.sha256(binary[start:end]).digest())
    assert result
    return result


def check(upstream):
    root = Path("public/models/characters")
    missing = {p.name for p in root.glob("*.glb")
               if not parse(p.read_bytes())[0]["asset"].get("extras", {}).get("license")}
    with Path("docs/glb-sources.csv").open(encoding="utf8", newline="") as file:
        rows = list(csv.DictReader(file))
    assert len(rows) == len(missing) == 41
    for row in rows:
        name = row["file"]
        missing.remove(name)
        data = (root / name).read_bytes()
        assert hashlib.sha256(data).hexdigest() == row["local_sha256"], name
        expected = row["source_sha256"]
        assert re.fullmatch("[a-f0-9]{64}", expected)
        prefix = "https://raw.githubusercontent.com/" + row["repository"] + "/"
        assert row["source_url"].startswith(prefix)
        assert re.match("[a-f0-9]{40}/", row["source_url"][len(prefix):]), name
        assert row["match"] == ("exact" if row["local_sha256"] == expected else "buffers")
        if upstream:
            original = (upstream / (expected + ".glb")).read_bytes()
            assert hashlib.sha256(original).hexdigest() == expected, name
            if row["match"] == "buffers":
                assert non_images(data) == non_images(original), name
    print("PASS 41 local GLB records" + (" and upstream payloads" if upstream else ""))
    print("File integrity only. Distribution rights require separate review.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream-dir", type=Path)
    check(parser.parse_args().upstream_dir)
