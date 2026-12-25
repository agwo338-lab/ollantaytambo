"""The sheets of the map (M) and what they are drawn from.

A sheet is one picture of the ground: a box, and pixels per degree of
longitude. The viewer (src/map/) lays the finer sheets over the coarser and
fades each in as the zoom reaches it, so a new site needs only a sheet of its
own here. Mercator throughout: shapes hold from Colombia to Chile, and x and y
are both in degrees (y = the Mercator ordinate, equal to latitude's at the
equator).
"""
import os
import numpy as np

RAW = 'data/raw/map'                 # downloads and gridded inputs, not committed
OUT = 'src/map/ground'               # the pictures and their index, committed
PAD = 64                             # px round a sheet, so its filters see past its edge

# name: west, north, east, south, px per degree, heights, land cover overview
SHEETS = {
    'continent': (-112, 15, -28, -57, 16, 'etopo60', 64),
    'andes-north': (-82.4, 3.5, -72.0, -10.2, 115, 'etopo15', 64),
    'andes-centre': (-79.4, -8.4, -63.0, -24.0, 115, 'etopo15', 64),
    'andes-south': (-73.2, -22.4, -63.2, -36.0, 115, 'etopo15', 64),
    'cusco-titicaca': (-75.2, -11.7, -69.0, -16.7, 270, 'etopo15', 32),
    'cusco': (-73.35, -12.8, -71.45, -13.85, 1200, 'cop30', 8),
    'urubamba': (-72.74, -13.01, -72.06, -13.41, 3600, 'cop30', 4),
    'yucay-cusco': (-72.14, -13.16, -71.80, -13.60, 3600, 'cop30', 4),
}
# Not drawn: the whole Andes on one grid, for the rivers and the roads (tools/map/lines.mjs).
GRIDS = {**SHEETS, 'andes': (-82.4, 4.5, -60, -37, 120, 'etopo15', 64)}


def merc(lat):
    return np.degrees(np.arctanh(np.sin(np.radians(lat))))


def unmerc(y):
    return np.degrees(np.arcsin(np.tanh(np.radians(y))))


def grid(name, pad=PAD):
    """The sheet's pixel grid: width, height, west and north in degrees of x and y, px per degree."""
    w, n, e, s, k = GRIDS[name][:5]
    W, H = round((e - w) * k), round((merc(n) - merc(s)) * k)
    return W + 2 * pad, H + 2 * pad, w - pad / k, float(merc(n)) + pad / k, k


def raw(*p):
    path = os.path.join(RAW, *p)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path
