"""Makes public/models/pen.bin from the ONNX file of Informative Drawings, anime style (MIT, Caroline Chan and others, 2022).
Usage: python tools/pen-model.py anime_style_512x512.onnx public/models/pen.bin
Every weight becomes 8 bits, with one scale for each output channel. Layout: for each layer in order, float32 scales, float32 biases, then the int8 weights."""
import sys
import numpy as np
import onnx
from onnx import numpy_helper

t = {i.name: numpy_helper.to_array(i) for i in onnx.load(sys.argv[1]).graph.initializer}
names = ['model0.1', 'model1.0', 'model1.3', *[f'model2.{b}.conv_block.{c}' for b in range(3) for c in (1, 5)], 'model3.0', 'model3.3', 'model4.1']
with open(sys.argv[2], 'wb') as f:
    for n in names:
        w, b = t[n + '.weight'].astype(np.float32), t[n + '.bias'].astype(np.float32)
        # tfjs order: height, width, in, out. A transposed convolution has height, width, out, in.
        up = n.startswith('model3'); w = w.transpose(2, 3, 1, 0)
        axes = (0, 1, 3) if up else (0, 1, 2); s = np.abs(w).max(axis=axes) / 127
        q = np.round(w / (s[None, None, :, None] if up else s)).astype(np.int8)
        f.write(s.astype('<f4').tobytes() + b.astype('<f4').tobytes() + q.tobytes() + b'\0' * (-q.size % 4))
