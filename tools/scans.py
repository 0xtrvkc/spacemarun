"""Builds src/scan/{tone,bump}.webp from CC0 photo scans: one 512 px tile per surface, stacked in a column.
tone: the scan's colour divided by its own average (128 = average), so a part keeps its own colour and gets the scan's stains.
bump: rg = normal, b = roughness against its average (128 = average).
Usage: python3 scans.py <folder with the cc0 repositories>   (names and authors are in the README)"""
import subprocess, sys, os, io
import numpy as np
from PIL import Image
ROOT = sys.argv[1]; N = 512
PH = lambda repo, name: (f'polyhaven-textures-{repo}', [f'{name}/1k/{name}_diff_1k.jpg', f'{name}/1k/{name}_nor_gl_1k.jpg', f'{name}/1k/{name}_rough_1k.jpg'])
AC = lambda repo, name: (f'ambientcg-materials-{repo}', [f'{name}/1K-JPG/{name}_1K-JPG_{k}.jpg' for k in ('Color', 'NormalGL', 'Roughness')])
# The order is the layer number in src/surface.ts. Last: how much of the scan's own colour stays (0 = only light and dark), and contrast.
TILES = [('paint', PH('metal', 'green_metal_rust'), .25, 1), ('steel', AC('metal', 'Metal005'), .2, 1), ('iron', AC('metal', 'Metal024'), .3, 1), ('rust', PH('metal', 'rusty_metal_05'), .35, .8),
  ('worn', PH('metal', 'rusty_metal_04'), .25, .7), ('concrete', PH('concrete', 'concrete_floor_02'), .6, 1), ('tread', PH('metal', 'metal_plate'), .15, 1), ('wood', PH('wood', 'brown_planks_03'), .5, 1),
  ('cloth', PH('textiles-and-leather-2', 'hessian_230'), .3, 1), ('leather', AC('leather', 'Leather014'), .5, 1), ('marble', AC('marble', 'Marble016'), .4, .8), ('brick', PH('brick-and-block', 'castle_brick_07'), .35, .9),
  ('mud', PH('ground-and-terrain', 'brown_mud_03'), .6, 1), ('asphalt', AC('asphalt', 'Asphalt012'), .6, 1), ('skin', AC('leather', 'Leather004'), .5, 1), ('crust', PH('concrete', 'concrete_floor_worn_02'), .4, 1)]
def get(repo, path):
    r = subprocess.run(['git', '-C', os.path.join(ROOT, repo), 'show', f'HEAD:{path}'], capture_output=True)
    if r.returncode: raise SystemExit(f'{repo} {path}: {r.stderr.decode()[:200]}')
    return Image.open(io.BytesIO(r.stdout)).convert('RGB').resize((N, N), Image.LANCZOS)
tone, bump = [], []
for name, (repo, paths), keep, contrast in TILES:
    c, n, r = (np.asarray(get(repo, p), np.float32) / 255 for p in paths)
    c = c ** 2.2; c = c / np.maximum(c.mean((0, 1)), .01); g = c.mean(2, keepdims=True); c = np.clip(1 + (g + (c - g) * keep - 1) * contrast, 0, 4)
    tone.append((np.sqrt(c / 4) * 255).astype(np.uint8)); rr = np.clip(.5 + (r.mean(2) - r.mean()) * 1.0, 0, 1)
    bump.append((np.dstack([n[..., 0], n[..., 1], rr]) * 255).astype(np.uint8)); print(name, 'rough', round(float(r.mean()), 2), 'spread', round(float(c.std()), 2))
out = os.path.join(os.path.dirname(__file__), '../src/scan')
Image.fromarray(np.vstack(tone)).save(f'{out}/tone.webp', quality=78, method=6); Image.fromarray(np.vstack(bump)).save(f'{out}/bump.webp', quality=84, method=6, use_sharp_yuv=True)
print({f: os.path.getsize(f'{out}/{f}') // 1024 for f in ('tone.webp', 'bump.webp')})
