"""The LiDAR elevation model of Saqsaywaman in the Cusco scene's frame.

Abate, N., "NCN OPUS 24 project, no. 577798. The Origins of the Inca Capital:
LiDAR derivates", Zenodo 10.5281/zenodo.18920925, CC BY 4.0: demAll.tif, 0.16 m,
UTM 19S, ellipsoidal heights. It is not committed; fetch it to
data/raw/cusco/lidar/demAll.tif (122 MB):

  curl -L -o data/raw/cusco/lidar/demAll.tif https://zenodo.org/api/records/18920925/files/demAll.tif/content

Two frames: the scan's own metres (X east, Y south of its north-west corner),
in which the sheets are read and the sketches drawn, and the scene's.
"""
import numpy as np
import rasterio

FILE = 'data/raw/cusco/lidar/demAll.tif'
R = 0.15971981  # m a cell
# The scan stands 42.5 m above the model's EGM2008 ground (the median over the
# esplanade and the fields north of it is 42.1 to 43.0; the geoid lies about
# that far over the ellipsoid here).
DATUM = 42.5
# Scan metres to scene metres: UTM 19S against the scene's equirectangular
# frame about Haukaypata, a fit good to 1 cm over the whole scan.
AX = (0.998828272, -0.0121492488, -934.084980)
AZ = (0.0121484426, 0.998486416, -1516.90121)


def scene(X, Y):
    X, Y = np.asarray(X, float), np.asarray(Y, float)
    return AX[0] * X + AX[1] * Y + AX[2], AZ[0] * X + AZ[1] * Y + AZ[2]


def scan(x, z):
    x, z = np.asarray(x, float) - AX[2], np.asarray(z, float) - AZ[2]
    det = AX[0] * AZ[1] - AX[1] * AZ[0]
    return (x * AZ[1] - z * AX[1]) / det, (z * AX[0] - x * AZ[0]) / det


def load():
    """The whole scan (rows from the north), heights above sea level, NaN where it saw nothing."""
    with rasterio.open(FILE) as d:
        a = d.read(1)
    a[(a < 3000) | (a > 4500)] = np.nan
    return a - DATUM
