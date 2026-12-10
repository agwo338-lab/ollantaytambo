"""Base images for the M map (src/map/). Run by hand; the output is committed.

  python3 tools/make-map.py

Needs Pillow and numpy, and two inputs that are not committed:
  - Natural Earth "Cross Blended Hypso with Shaded Relief and Water", 1:50m
    (HYP_50M_SR_W.tif, public domain), path as MAP_NE env var or argv[1];
    https://naciscdn.org/naturalearth/50m/raster/HYP_50M_SR_W.zip
  - the Copernicus GLO-30 tile in data/raw/ (npm run fetch-dem).

Writes src/map/andes.jpg (the Andes at 30 px per degree) and
src/map/urubamba.jpg (the Urubamba valley from Ollantaytambo to Machu Picchu
at 2 arc-seconds, coloured to match). Bounds go in src/shared/map.js.
"""
import os, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
OUT = 'src/map'
ANDES = (-84, 6, -56, -42)                  # west, north, east, south
VALLEY = (-72.72, -13.02, -72.08, -13.40)

ne = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('MAP_NE', 'HYP_50M_SR_W.tif')
im = Image.open(ne)
k = im.width / 360
w, n, e, s = ANDES
im.crop((round((w + 180) * k), round((90 - n) * k), round((e + 180) * k), round((90 - s) * k))) \
  .convert('RGB').save(f'{OUT}/andes.jpg', quality=86, optimize=True, progressive=True)

# The valley: hypsometric tint after Natural Earth's ramp, times a hillshade
# lit from the north-west as maps are, at half the DEM's resolution.
dem = np.array(Image.open('data/raw/Copernicus_DSM_COG_10_S14_00_W073_00_DEM.tif'), dtype=np.float32)
N = dem.shape[0]                            # 1 arc-second cells, row 0 = -13°
w, n, e, s = VALLEY
x0, x1 = round((w + 73) * N), round((e + 73) * N)
y0, y1 = round((-13 - n) * N), round((-13 - s) * N)
z = dem[y0:y1, x0:x1]
z = z[: z.shape[0] // 2 * 2, : z.shape[1] // 2 * 2].reshape(z.shape[0] // 2, 2, z.shape[1] // 2, 2).mean((1, 3))
cell = 2 * 30.87                            # m per 2" cell (lat 13°)
gy, gx = np.gradient(z, cell * 1.0, cell * np.cos(np.radians(13.2)))
az, alt = np.radians(315), np.radians(45)
slope = np.arctan(np.hypot(gx, gy))
aspect = np.arctan2(-gx, gy)
shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
shade = np.clip(shade, 0, 1)
ramp = [(1500, (122, 163, 120)), (2500, (152, 180, 134)), (3200, (190, 190, 150)),
        (3800, (205, 184, 150)), (4400, (196, 170, 140)), (4900, (200, 196, 190)),
        (5200, (238, 240, 242)), (6500, (250, 250, 252))]
hs, cs = np.array([r[0] for r in ramp], float), np.array([r[1] for r in ramp], float)
rgb = np.stack([np.interp(z, hs, cs[:, i]) for i in range(3)], -1)
rgb *= (0.55 + 0.6 * shade)[..., None]
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(f'{OUT}/urubamba.jpg', quality=84, optimize=True, progressive=True)
print('wrote', OUT, z.shape)
