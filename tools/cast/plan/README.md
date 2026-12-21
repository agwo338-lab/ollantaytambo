# A plan straight from the 2005 cloud (pilot)

Pilot behind `research/machu-picchu/2026-12-21-build-process-review.md`: the
llaqta's walls drawn from the cloud's vertical faces, and the model measured
against them. Nothing here is a bake input. Run from the repository root;
`<s>` is a scratch folder (about 2 GB). The cloud is `data/raw/cast/tdar`
(not committed; CC BY-NC 3.0, credit in `data/sites/machu-picchu/levels/README.md`).
Scan renderings are for looking, not for committing.

| Command | Takes | Writes |
|---|---|---|
| `python3 tools/cast/plan/unpack.py <s>` | 26 s | the cloud in the scene frame, `cloud/*.npy` |
| `python3 tools/cast/plan/grid.py <s>` | 3 s | `grid.npz`: 0.2 m cells, lowest and highest surface, tallest vertical face |
| `python3 tools/cast/plan/lines.py <s> -185,-195,250,430` | 8 s | `segs-all.json`: straight wall lines with foot and top |
| `python3 tools/cast/plan/draft.py <s> x0,z0,x1,z1` | 5 s | `plan.json`: lines joined and typed (retaining, free-standing), and the ground between them |
| `node tools/cast/plan/model-plan.mjs <s>` | 70 s | the built wall network, for the two below |
| `python3 tools/cast/plan/score.py <s>` | 13 s | how much of the model's walls lies on a scanned wall, beside chance |
| `python3 tools/cast/plan/sheet.py <s> x0,z0,x1,z1 <px/m> out.png osm,model` | 1 s | the scan's faces as a plan, OpenStreetMap and the model over it |

Side by side (model, draft, cloud): `model-parts.mjs <s> <box>`,
`view/mesh.py <s>`, then `NODE_PATH=$(npm root -g) node
tools/cast/plan/view/shot.cjs <s> '[["name",[eye],[target],fov]]'` →
`v-<name>-{ruin,plan,cloud}.png`.
