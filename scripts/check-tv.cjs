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
  await p.locator('[data-period="2"]').click()
  const cards=p.locator('#tower .tgrid article')
  await cards.nth(5).scrollIntoViewIfNeeded()
  await p.waitForFunction(()=>[...document.querySelectorAll('#tower .tgrid article')].slice(0,6).every(el=>window.Chart?.getChart(el.querySelector('canvas'))))
  const target=await cards.nth(5).locator('canvas').evaluate(el=>{
   const ds=Chart.getChart(el).data.datasets[1]
   return [ds.label,ds.type,ds.borderDash,ds.data]
  })
  assert.deepEqual(target,['Mục tiêu','line',[7,4],Array(5).fill(.3)])
  const axes=await cards.evaluateAll(els=>els.slice(0,6).map(el=>Chart.getChart(el.querySelector('canvas')).scales.x.ticks.map(t=>t.label)))
  for(const axis of axes){
   assert.equal(axis.length,5)
   assert.ok(axis.every(t=>Array.isArray(t)&&/W\d+$/.test(t[0])&&/^\d{2}\/\d{2}$/.test(t[1])),JSON.stringify(axis))
  }
  assert.equal(await cards.nth(4).locator('.tnote').textContent(),'')
  await p.locator('[data-period="1"]').click()
  const kpis=await p.locator('.tkpis').innerText()
  const period=await p.locator('.tdate').innerText()
  await p.locator('header .primary').click()

  await p.waitForTimeout(1200)
  const visible=p.locator('#tower .tgrid article:visible')
  assert.equal(await visible.count(),8)
  assert.equal(await visible.locator('canvas:visible').count(),8)
  assert.equal(await p.locator('.tkpis').innerText(),kpis)
  assert.equal(await p.locator('#tvPeriod').innerText(),period)
  await p.locator("#screen button").last().click()
  const strip=p.locator('#tprebuild')
  await strip.evaluate(el=>el.innerHTML=prebuildHTML({a:'2027-01-01',b:'2027-01-01',extra:0,plan:0,actual:0},false,true))
  assert.match(await strip.innerText(),/0 tr/)
  await strip.screenshot({path:"/tmp/pre.png"})
  assert.ok((await strip.boundingBox()).height<=60)
  await strip.locator('summary').click()
  assert.match(await strip.innerText(),/01\/01\/2027/)
  await strip.locator('summary').click()
  await p.locator("header .primary").click()
  await p.waitForTimeout(500)
  const bounds=await visible.evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}}))
  assert.ok(bounds.every(r=>r.top>=0&&r.bottom<= (width===1366?768:1080)&&r.height>90),JSON.stringify(bounds))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight))
  await p.screenshot({path:'/tmp/tv-overview-'+width+'.png'})
  await p.locator('#screen button').last().click()
  assert.equal(await p.locator('#tower .tgrid article:visible').count(),8)
  assert.deepEqual(errors,[])
  console.log('PASS TV',width)
  await p.close()
 }
 }finally{await browser.close()}
})()
