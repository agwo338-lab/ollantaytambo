import { writeFileSync } from 'node:fs';
process.env.BAKE_SITE='machu-picchu';
const { LOD } = await import('../../review/lib.mjs');
const { siteParts } = await import('../../bake/sites/machu-picchu.mjs');
const log=console.log; console.log=()=>{}; const site=siteParts({LOD}); console.log=log;
const T=site.llaqta.debug, N=T.network;
const { loadMeasured } = await import('../../bake/measured.mjs'); const M=loadMeasured();
const V=N.V??N.verts; const walls=T.wallEdges.map((w)=>({a:[V[w.a].x,V[w.a].z],b:[V[w.b].x,V[w.b].z],kind:w.kind,key:w.tag?.key??null,cls:w.tag?.cls??null,src:w.tag?.src??null,hi:T.levels[w.hi]?.y??T.levels[w.hi]??null,lo:T.levels[w.lo]?.y??T.levels[w.lo]??null}));
console.log(Object.keys(N),Object.keys(T.wallEdges[0]));
const RES=0.5,box=[-190,-200,252,436],W=884,H=1272,g=new Float32Array(W*H),sx=new Float32Array(W*H),sz=new Float32Array(W*H);
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=box[0]+(i+.5)*RES,z=box[1]+(j+.5)*RES;g[j*W+i]=site.llaqta.groundAt(x,z)??NaN;const s=M.shiftAt(x,z);sx[j*W+i]=s.x;sz[j*W+i]=s.z;}
writeFileSync(process.argv[2]+'/ground.f32',Buffer.from(g.buffer));writeFileSync(process.argv[2]+'/sx.f32',Buffer.from(sx.buffer));writeFileSync(process.argv[2]+'/sz.f32',Buffer.from(sz.buffer));
writeFileSync(process.argv[2]+'/walls.json',JSON.stringify(walls));
