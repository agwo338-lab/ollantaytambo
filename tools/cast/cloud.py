"""The CAST 2005 registered cloud (MP2005_GR.txt, read by read_cloud.py) as
numpy memmaps, and the transform that takes it to the scene frame.

The cloud's own frame is that of the scan the registration was locked to
(Day1_scan1_3cm, scan location 1A on the plan map: its matrix in
Scan_Matrices is a pure axis swap): metres, z up, origin at the scanner. The
transform to the scene (register_cloud.py) is a levelling rotation, a
rotation about up, a plan shift and a vertical shift:

    (E, N, U) = Rz(theta) . L . p + (tE, tN, tU);  scene x = E, y = U, z = -N
"""
import json, math, os
import numpy as np

HERE = os.path.dirname(__file__)
REG = os.path.join(HERE, 'registration-2005.json')
CHUNK = 4_000_000


def cloud_dir():
    d = os.environ.get('CAST_CLOUD')
    if not d:
        raise SystemExit('set CAST_CLOUD to the directory read_cloud.py wrote')
    return d


def load(d=None):
    d = d or cloud_dir()
    xyz = np.memmap(os.path.join(d, 'cloud.xyz.f32'), dtype='<f4', mode='r').reshape(-1, 3)
    inten = np.memmap(os.path.join(d, 'cloud.i.u8'), dtype=np.uint8, mode='r')
    return xyz, inten


def rz(theta_deg):
    c, s = math.cos(math.radians(theta_deg)), math.sin(math.radians(theta_deg))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def matrix(reg):
    """3x4 matrix taking cloud (x, y, z) to scene (E, N, U)."""
    R = rz(reg['theta']) @ np.array(reg['level'])
    return np.c_[R, np.array(reg['t'])]


def chunks(xyz, M=None, start=0, stop=None, extra=None):
    """Yield (start, ENU float64 array[, extra slice]) in chunks."""
    stop = len(xyz) if stop is None else stop
    for s in range(start, stop, CHUNK):
        a = np.asarray(xyz[s:min(s + CHUNK, stop)], dtype=np.float64)
        if M is not None:
            a = a @ M[:, :3].T + M[:, 3]
        yield (s, a) if extra is None else (s, a, np.asarray(extra[s:min(s + CHUNK, stop)]))


def lohi(xyz, M, res, box):
    """Lowest and highest U and the count per cell of a res grid over box
    (E0, N0, E1, N1); rows north to south."""
    E0, N0, E1, N1 = box
    W, H = int(math.ceil((E1 - E0) / res)), int(math.ceil((N1 - N0) / res))
    lo = np.full(W * H, np.inf, np.float32); hi = np.full(W * H, -np.inf, np.float32); cnt = np.zeros(W * H, np.int32)
    for _, a in chunks(xyz, M):
        i = np.floor((a[:, 0] - E0) / res).astype(np.int64); j = np.floor((N1 - a[:, 1]) / res).astype(np.int64)
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        c = j[ok] * W + i[ok]; u = a[ok, 2].astype(np.float32)
        np.minimum.at(lo, c, u); np.maximum.at(hi, c, u); cnt += np.bincount(c, minlength=W * H).astype(np.int32)
    return lo.reshape(H, W), hi.reshape(H, W), cnt.reshape(H, W)


def save_reg(reg):
    json.dump(reg, open(REG, 'w'), indent=1)


def load_reg():
    return json.load(open(REG))
