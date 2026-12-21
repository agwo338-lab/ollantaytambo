# The model beside the cloud from the same cameras: one row per view, model left, cloud right.
#   python3 tools/cast/plan/compare.py <s> out.png '[["name",[eye x,y,z],[target x,y,z],fov], ...]'
# Run model-parts.mjs first (it writes the model's triangles), after every change of the plan or the builder.
import json, os, subprocess, sys
from PIL import Image
S, out, views = sys.argv[1:4]
env = {**os.environ, 'NODE_PATH': subprocess.check_output(['npm', 'root', '-g'], text=True).strip()}
subprocess.run(['node', 'tools/cast/plan/view/shot.cjs', S, views], env=env, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
rows = []
for v in json.loads(views):
    q = [Image.open(f'{S}/v-{v[0]}-{k}.png').convert('RGB') for k in ('ruin', 'cloud')]
    for i in q: i.thumbnail((760, 760))
    rows.append(q)
h = rows[0][0].height; I = Image.new('RGB', (1520, h*len(rows)))
for i, (a, b) in enumerate(rows): I.paste(a, (0, i*h)); I.paste(b, (760, i*h))
I.save(out); print(out, I.size)
