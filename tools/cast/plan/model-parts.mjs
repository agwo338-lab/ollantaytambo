import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
process.env.BAKE_SITE='machu-picchu'; const S=process.argv[2], [x0,z0,x1,z1]=process.argv[3].split(',').map(Number);
const { LOD } = await import('../../review/lib.mjs'); const { siteParts } = await import('../../bake/sites/machu-picchu.mjs');
const log=console.log; console.log=()=>{}; const site=siteParts({LOD}); console.log=log;
const f=(n)=>{const b=readFileSync(`${S}/${n}.f32`);return new Float32Array(b.buffer,b.byteOffset,b.length/4);}; const sx=f('sx'),sz=f('sz');
const out=[],col=[]; const parts=site.parts??site; console.log(Object.keys(site));
for(const p of parts){ if(!p.geometry||p.occluder||/life|tree|veget|corridor|surround|roof|fringe|timber/.test(p.name)) continue; const g=p.geometry.index?p.geometry.toNonIndexed():p.geometry, a=g.attributes.position.array; let n=0; 
  for(let i=0;i<a.length;i+=9){ const cx=(a[i]+a[i+3]+a[i+6])/3, cz=(a[i+2]+a[i+5]+a[i+8])/3; if(cx<x0||cx>x1||cz<z0||cz>z1) continue; const k=Math.floor((cz+200)*2)*884+Math.floor((cx+190)*2); n++;
    for(let v=0;v<9;v+=3) out.push(a[i+v]-sx[k],a[i+v+1],a[i+v+2]-sz[k]); }
  if(n) console.log(p.name,n); }
mkdirSync(`${S}/web`,{recursive:true}); writeFileSync(`${S}/web/ruin.f32`,Buffer.from(new Float32Array(out).buffer));
