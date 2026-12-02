const { chromium } = require('playwright')
;(async()=>{
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:760,height:290},deviceScaleFactor:2})
  await p.goto('http://localhost:8765/demo.html'); await p.waitForFunction(()=>window.ready)
  let n=0; const shot=async(times=1)=>{for(let i=0;i<times;i++) await p.screenshot({path:`frames/${String(n++).padStart(4,'0')}.png`})}
  await p.evaluate(()=>setQuery('')); await shot(6)
  for (const q of ['iphnoe pro','samsng galxy','plasytation 5']) {
    for (let i=1;i<=q.length;i++){ await p.evaluate(s=>setQuery(s),q.slice(0,i)); await shot(1) }
    await shot(18)
    for (let i=q.length-1;i>=0;i--){ if(i%3) continue; await p.evaluate(s=>setQuery(s),q.slice(0,i)); await shot(1) }
    await p.evaluate(()=>setQuery('')); await shot(4)
  }
  await b.close(); console.log(n)
})()
