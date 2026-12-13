"""Stream the CAST 2005 registered cloud (tDAR doi 10.6067/XCV8H70GPJ,
MP2005_L2/MP2005_GR.txt: 2.9 GB of ASCII lines `x y z intensity`) into
compact binary files, without holding it in memory.

Usage: python3 -I tools/cast/read_cloud.py <MP2005_GR.txt> <out-dir>

Writes <out-dir>/cloud.xyz.f32 (N x 3 little-endian float32, the file's own
frame, metres), <out-dir>/cloud.i.u8 (intensity, clipped to 0-255) and
<out-dir>/cloud.json (count, extents, intensity histogram). Run once; the
other tools read these with numpy.memmap.
"""
import json, os, sys
import numpy as np
import pandas as pd


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    fx = open(os.path.join(dst, 'cloud.xyz.f32'), 'wb')
    fi = open(os.path.join(dst, 'cloud.i.u8'), 'wb')
    n = 0; lo = np.full(3, np.inf); hi = np.full(3, -np.inf)
    ihist = np.zeros(4097, np.int64); imin, imax = np.inf, -np.inf; ncols = None
    reader = pd.read_csv(src, sep=r'\s+', header=None, engine='c', chunksize=4_000_000, dtype=np.float64)
    for ch in reader:
        a = ch.to_numpy()
        ncols = a.shape[1]
        xyz = a[:, :3]
        lo = np.minimum(lo, xyz.min(0)); hi = np.maximum(hi, xyz.max(0))
        fx.write(xyz.astype('<f4').tobytes())
        if ncols > 3:
            it = a[:, 3]
            imin = min(imin, float(it.min())); imax = max(imax, float(it.max()))
            ihist += np.bincount(np.clip(it, 0, 4096).astype(int), minlength=4097)
            fi.write(np.clip(it, 0, 255).astype(np.uint8).tobytes())
        n += len(a)
        print(f'{n:,} points', flush=True)
    fx.close(); fi.close()
    meta = {'source': os.path.basename(src), 'points': n, 'columns': ncols, 'min': lo.tolist(), 'max': hi.tolist(),
            'intensity': {'min': imin, 'max': imax, 'hist_nonzero': {int(k): int(v) for k, v in enumerate(ihist) if v}}}
    json.dump(meta, open(os.path.join(dst, 'cloud.json'), 'w'), indent=1)
    print(json.dumps({k: v for k, v in meta.items() if k != 'intensity'}), 'intensity', imin, imax)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
