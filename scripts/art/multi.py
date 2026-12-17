"""List item cut-outs that contain several comparable objects (SD likes to draw sets of three)."""
import glob, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

flag = []
for f in sorted(glob.glob("art/raw/item-*.cut.png")):
    a = np.array(Image.open(f).convert("RGBA").resize((256, 256)))[..., 3] > 40
    # merge nearby fragments so one ornate object isn't counted as many
    a = ndimage.binary_closing(a, iterations=3)
    lab, n = ndimage.label(a)
    if n < 2:
        continue
    sizes = sorted(ndimage.sum(a, lab, range(1, n + 1)), reverse=True)
    if sizes[1] > 0.35 * sizes[0] and sizes[1] > 0.04 * a.size:
        flag.append(os.path.basename(f).replace(".cut.png", ""))
print(",".join(flag))
print(len(flag), file=sys.stderr)
