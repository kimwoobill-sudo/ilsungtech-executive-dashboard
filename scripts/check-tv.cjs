const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 for(const width of [1366,1920]){
  const p=await browser.newPage({viewport:{width,height:width===1366?768:1080}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/app.js*',r=>r.fulfill({body:''}))
  await p.goto(process.env.DASHBOARD_TEST_URL||'http://localhost:8141/')
  await p.evaluate(()=>{
   openDashboard('tv-test',async()=>{throw Error('offline')},{rows:[]},()=>{},()=>60,()=>0,false)
   sample=true;draw()
  })
  await p.locator('[data-period="1"]').click()
  const kpis=await p.locator('.tkpis').innerText()
  const period=await p.locator('.tdate').innerText()
  await p.locator('header .primary').click()
  await p.locator('#tvPlay').click({timeout:2500})
  for(const n of [0,1,2,0]){
   await p.waitForTimeout(400)
   const visible=p.locator('#tower article:visible')
   assert.deepEqual(await visible.evaluateAll(els=>els.map(el=>+el.dataset.index)),[[0,1,2],[3,4,5],[6,7]][n])
   assert.equal(await visible.locator('canvas:visible').count(),await visible.count())
   assert.equal(await p.locator('.tkpis').innerText(),kpis)
   assert.equal(await p.locator('#tvPeriod').innerText(),period)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight))
   await p.keyboard.press('ArrowRight')
  }
  await p.locator('#screen button').last().click()
  assert.equal(await p.locator('#tower article:visible').count(),8)
  assert.deepEqual(errors,[])
  console.log('PASS TV',width)
  await p.close()
 }
 }finally{await browser.close()}
})()
