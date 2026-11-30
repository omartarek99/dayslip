"""Generates public/paper-crumple.jpg: crumpled paper with flat facets and sharp creases.
Heights sit on a random triangle mesh, warped so no grid shows; lit from the top left, each
triangle becomes one flat facet, like a sheet balled up and smoothed out. Our own texture.
Run: python scripts/paper-texture.py"""
import numpy as np
from PIL import Image

rng = np.random.default_rng(5)
W, H = 704, 2000  # 2x the receipt width
y, x = np.mgrid[0:H, 0:W].astype(np.float64)


def smooth(size, amp):
    n = rng.standard_normal((H, W))
    f = np.hypot(np.fft.fftfreq(W)[None, :], np.fft.fftfreq(H)[:, None])
    out = np.real(np.fft.ifft2(np.fft.fft2(n) * np.exp(-((f * size) ** 2))))
    return out / out.std() * amp


def facets(cell, warp):
    gx = (x + smooth(cell * 2, warp)) / cell + 1
    gy = (y + smooth(cell * 2, warp)) / cell + 1
    nodes = rng.uniform(-1, 1, (int(H / cell) + 6, int(W / cell) + 6))
    flip = rng.random(nodes.shape) < 0.5
    i = np.clip(np.floor(gy).astype(int), 0, nodes.shape[0] - 2)
    j = np.clip(np.floor(gx).astype(int), 0, nodes.shape[1] - 2)
    fy, fx = gy - i, gx - j
    h00, h10, h01, h11 = nodes[i, j], nodes[i, j + 1], nodes[i + 1, j], nodes[i + 1, j + 1]
    fl = flip[i, j]
    # Split each warped quad into two triangles along a random diagonal
    a = np.where(fx + fy < 1, h00 + (h10 - h00) * fx + (h01 - h00) * fy,
                 h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fy))
    b = np.where(fx > fy, h00 + (h10 - h00) * fx + (h11 - h10) * fy,
                 h00 + (h01 - h00) * fy + (h11 - h01) * fx)
    return np.where(fl, b, a) * cell


h = facets(140, 22) + 0.5 * facets(55, 9) + 0.15 * facets(24, 4)
dx = np.gradient(h, axis=1)
dy = np.gradient(h, axis=0)
light = np.array([-0.45, -0.7, 0.55])
light /= np.linalg.norm(light)
shade = (-dx * light[0] - dy * light[1] + light[2]) / np.sqrt(dx**2 + dy**2 + 1)
shade = (shade - np.median(shade)) / shade.std()

# Mostly white, facets in soft greys; multiplied over the paper colour in CSS
tone = np.clip(0.95 + shade * 0.045, 0.78, 1.0)
Image.fromarray((tone * 255).astype(np.uint8)).save('public/paper-crumple.jpg', quality=82, optimize=True)
print('ok', round(float(tone.min()), 3), round(float(tone.mean()), 3))
