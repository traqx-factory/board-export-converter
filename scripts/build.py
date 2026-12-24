#!/usr/bin/env python3
"""Builds one ZIP for Firefox and one for Chrome and Edge from the same source.

The only difference is the Firefox block in the manifest, which Chrome would warn about.
"""
import json, pathlib, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
src, dist = root / "src", root / "dist"
dist.mkdir(exist_ok=True)
manifest = json.loads((src / "manifest.json").read_text())
for target in ("firefox", "chrome-edge"):
    m = dict(manifest)
    if target != "firefox":
        del m["browser_specific_settings"]
    out = dist / f"{root.name}-{m['version']}-{target}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(p for p in src.rglob("*") if p.is_file() and p.suffix != ".svg"):
            name = f.relative_to(src).as_posix()
            data = (json.dumps(m, indent=2) + "\n").encode() if name == "manifest.json" else f.read_bytes()
            info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, data)
    print(out.relative_to(root), out.stat().st_size, "bytes")
