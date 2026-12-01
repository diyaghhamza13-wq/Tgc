const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname;
const types = {'.html':'text/html','.js':'text/javascript'};
const srv = http.createServer((q,r)=>{ const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end();return;} r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}); r.end(d);});});
(async()=>{
  await new Promise(res=>srv.listen(0,res));
  const b = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p = await b.newPage({viewport:{width:720,height:1280}});
  p.on('console', m=>console.log('PAGE', m.text())); p.on('pageerror', e=>console.log('ERR', e.message));
  await p.goto('http://localhost:'+srv.address().port+'/'+(process.env.PAGE||'index.html'));
  await p.waitForFunction('window.ready===true', null, {timeout:20000});
  const mode = process.argv[2]; const outDir = process.argv[3]; fs.mkdirSync(outDir,{recursive:true});
  let times;
  if (mode==='preview') times = process.argv.slice(4).map(Number);
  else { const window_DUR = await p.evaluate(()=>window.DUR); const n = Math.round(window_DUR*30); const start = +(process.argv[4]||0), end = +(process.argv[5]||n); times = [...Array(n).keys()].slice(start,end).map(i=>i/30); }
  const t0 = Date.now();
  for (let i=0;i<times.length;i++){
    await p.evaluate(t=>window.renderAt(t), times[i]);
    const d = await p.evaluate(()=>window.grab());
    const name = mode==='preview' ? `p_${times[i].toFixed(2)}.png` : `f_${String(Math.round(times[i]*30)).padStart(4,"0")}.png`;
    fs.writeFileSync(path.join(outDir,name), Buffer.from(d.split(',')[1],'base64'));
    if (i%60===0) console.log(i, ((Date.now()-t0)/1000).toFixed(1)+'s');
  }
  await b.close(); srv.close();
})();
