const {chromium}=require('playwright'),http=require('http'),fs=require('fs');const S=process.argv[2];
const V=JSON.parse(process.argv[3]);
(async()=>{const srv=http.createServer((q,s)=>{const f=q.url==='/'?__dirname+'/index.html':q.url.startsWith('/three/')?__dirname+'/../../../../node_modules/three/build'+q.url.slice(6):S+'/web'+q.url;if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s);}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1100,height:700}});p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text()));
await p.goto('http://localhost:'+srv.address().port);await p.waitForFunction('window.ready',{timeout:90000});
for(const [v,e,t,f] of V)for(const n of['ruin','plan','cloud']){await p.evaluate(([n,e,t,f])=>shot(n,e,t,f),[n,e,t,f]);await p.screenshot({path:`${S}/v-${v}-${n}.png`});}
await b.close();srv.close();})();
