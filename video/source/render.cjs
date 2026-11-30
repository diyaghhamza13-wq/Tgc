const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname;
const types = {'.html':'text/html','.js':'text/javascript'};
const srv = http.createServer((q,r)=>{ const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end();return;} r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}); r.end(d);});});
(async()=>{
  await new Promise(res=>srv.listen(8765,res));
  const b = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p = await b.newPage({viewport:{width:720,height:1280}});
  p.on('console', m=>console.log('PAGE', m.text())); p.on('pageerror', e=>console.log('ERR', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction('window.ready===true', null, {timeout:20000});
  const mode = process.argv[2]; const outDir = process.argv[3]; fs.mkdirSync(outDir,{recursive:true});
  let times;
  if (mode==='preview') times = process.argv.slice(4).map(Number);
  else { const n = Math.round(32.1*30); times = [...Array(n).keys()].map(i=>i/30); }
  const t0 = Date.now();
  for (let i=0;i<times.length;i++){
    await p.evaluate(t=>window.renderAt(t), times[i]);
    const d = await p.evaluate(()=>window.grab());
    const name = mode==='preview' ? `p_${times[i].toFixed(2)}.png` : `f_${String(i).padStart(4,'0')}.png`;
    fs.writeFileSync(path.join(outDir,name), Buffer.from(d.split(',')[1],'base64'));
    if (i%60===0) console.log(i, ((Date.now()-t0)/1000).toFixed(1)+'s');
  }
  await b.close(); srv.close();
})();
