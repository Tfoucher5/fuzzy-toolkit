const { chromium } = require('playwright'); const fs=require('fs')
;(async()=>{
  const name=process.argv[2]; const b=await chromium.launch()
  const p=await b.newPage({viewport:{width:760,height:400},deviceScaleFactor:2})
  await p.goto('http://localhost:8765/scenes.html'); await p.waitForFunction(()=>window.ready)
  const {h,n}=await p.evaluate(nm=>load(nm),name); await p.setViewportSize({width:760,height:h})
  fs.rmSync('frames_'+name,{recursive:true,force:true}); fs.mkdirSync('frames_'+name)
  for(let i=0;i<n;i++){await p.evaluate(i=>show(i),i); await p.screenshot({path:`frames_${name}/${String(i).padStart(4,'0')}.png`})}
  await b.close(); console.log(name,n)
})()
