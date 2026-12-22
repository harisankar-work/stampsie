"""Rebuild public/models/*.json from the @upscalerjs/esrgan-slim npm package.

  npm pack @upscalerjs/esrgan-slim@1.0.0 && tar xzf upscalerjs-esrgan-slim-1.0.0.tgz
  pip install numpy
  python tools/convert-models.py package public/models

Weights go from 32-bit to 16-bit and are stored as base64 inside JSON.
"""
import base64, json, sys
from pathlib import Path
import numpy as np

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
for scale in ("x2", "x4"):
    d = src / "models" / scale
    model = json.loads((d / "model.json").read_text())
    raw = (d / "group1-shard1of1.bin").read_bytes()
    pos, specs, packed = 0, [], b""
    for w in model["weightsManifest"][0]["weights"]:
        assert w["dtype"] == "float32" and "quantization" not in w, w
        n = int(np.prod(w["shape"]))
        a = np.frombuffer(raw, "<f4", n, pos)
        pos += 4 * n
        packed += a.astype("<f2").tobytes()
        specs.append({**w, "quantization": {"dtype": "float16", "original_dtype": "float32"}})
    assert pos == len(raw), "weights left over"
    path = out / f"slim-{scale}.json"
    path.write_text(json.dumps({"modelTopology": model["modelTopology"], "weightSpecs": specs, "data": base64.b64encode(packed).decode()}))
    print(path, path.stat().st_size, "bytes")
