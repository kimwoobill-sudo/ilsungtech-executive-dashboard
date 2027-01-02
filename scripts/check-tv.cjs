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
  await p.locator('#tprebuild').evaluate(el=>el.innerHTML='<article><b>Prebuild · Vượt kế hoạch đến D−1</b><strong>87,43 tr</strong><p>01/12/2026 – 30/12/2026 · Kế hoạch 14,33 tỷ · Thực tế GMES 14,42 tỷ</p><p>Tiềm năng prebuild chưa xác nhận xuất. Chưa cộng vào doanh thu và lợi nhuận chính. Cần đối chiếu PO để tránh tính trùng.</p></article>')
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
