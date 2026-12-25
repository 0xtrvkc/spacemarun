"""Builds src/scan/room.webp: what shiny things reflect. A real station hall at night (Poly Haven, Dresden Station Night, CC0),
seen in a mirror ball, stored as sqrt(light / 4). Usage: python3 mirror.py <folder with the cc0 repositories>"""
import os, subprocess, sys, tempfile
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2, numpy as np
raw = subprocess.run(['git', '-C', sys.argv[1] + '/polyhaven-hdris-interiors', 'show', 'HEAD:dresden_station_night/dresden_station_night_1k.hdr'], capture_output=True, check=True).stdout
with tempfile.NamedTemporaryFile(suffix='.hdr') as f: f.write(raw); f.flush(); sky = cv2.imread(f.name, cv2.IMREAD_UNCHANGED)[..., ::-1]
sky = sky / np.average(sky.mean(2), weights=np.sin((np.arange(sky.shape[0]) + .5) / sky.shape[0] * np.pi)[:, None].repeat(sky.shape[1], 1)) * .42
sky = sky.mean(2, keepdims=True) * .55 + sky * .45                       # the lamps' colour is added in the shader
n, S = 256, 2; g = (np.arange(n * S) + .5) / (n * S) * 2 - 1; x, y = np.meshgrid(g, g); f = np.minimum(1, x * x + y * y); s = 2 * np.sqrt(1 - f); X, Y, Z = x * s, y * s, 1 - 2 * f
u = (np.arctan2(X, -Z) / (2 * np.pi) + .5) * sky.shape[1]; v = np.arccos(np.clip(Y, -1, 1)) / np.pi * sky.shape[0]
ball = cv2.remap(np.minimum(sky, 24).astype(np.float32), u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); ball = cv2.resize(ball, (n, n), interpolation=cv2.INTER_AREA)
out = (np.sqrt(np.clip(ball, 0, 4) / 4) * 255).astype(np.uint8)          # first row = y at the bottom, like the textures made in code
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/scan/room.webp'); cv2.imwrite(path, out[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 88]); print(os.path.getsize(path) // 1024, 'KB', ball.max(), ball.mean())
