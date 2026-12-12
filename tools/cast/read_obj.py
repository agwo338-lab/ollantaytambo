"""Read the CAST Machu Picchu OBJ meshes (PolyWorks exports, 2009) into numpy.

Usage: python3 -I tools/cast/read_obj.py data/raw/cast/obj  ->  data/raw/cast/npz/<name>.npz

Each OBJ holds `v x y z r g b` lines (grey intensity repeated in r, g, b) and
`f a b c` triangles (1-based). Units and axes differ between meshes (metres or
millimetres; see register.py); this reader keeps them as stored.
"""
import sys, os, re
import numpy as np


def read_obj(path):
    vs, fs = [], []
    with open(path, 'rb') as fh:
        for line in fh:
            if line.startswith(b'v '):
                vs.append(line[2:])
            elif line.startswith(b'f '):
                fs.append(line[2:])
    v = np.array(b' '.join(x.strip() for x in vs).split(), dtype=np.float64)
    ncol = len(vs[0].split())
    v = v.reshape(-1, ncol)
    f = np.array([int(t.split(b'/')[0]) for x in fs for t in x.split()], dtype=np.int64).reshape(-1, 3) - 1
    return v[:, :3], (v[:, 3] if ncol > 3 else None), f


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    for root, _, files in os.walk(src):
        for name in sorted(files):
            if not name.endswith('.obj'):
                continue
            out = os.path.join(dst, re.sub(r'(_50dec)?\.obj$', '', name) + '.npz')
            if os.path.exists(out):
                continue
            xyz, grey, faces = read_obj(os.path.join(root, name))
            np.savez(out, xyz=xyz.astype(np.float64), grey=grey.astype(np.uint8) if grey is not None else np.zeros(len(xyz), np.uint8), faces=faces.astype(np.int32))
            lo, hi = xyz.min(0), xyz.max(0)
            print(f'{name}: {len(xyz)} vertices, {len(faces)} triangles, min {lo.round(2)}, max {hi.round(2)}, extent {(hi - lo).round(2)}')


if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else 'data/raw/cast/obj'
    main(src, sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(src.rstrip('/')), 'npz'))
