const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2027-01-02T12:00:00Z']))}static now(){return RealDate.parse('2027-01-02T12:00:00Z')}}})
  await p.route('https://**/*',r=>r.request().url().endsWith('/auth/v1/settings')?r.fulfill({json:{external:{google:false}}}):r.abort())
  await p.goto(process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:8142/')
  await p.waitForFunction(()=>typeof window.mountOperationsLive==='function')
  await p.evaluate(()=>{
   window.qualityReads=[];let release,hold=true;const gate=new Promise(resolve=>release=resolve)
   window.releaseQualityHistory=()=>{hold=false;release()}
   const read=async(date,force,filter)=>{
    if(filter?.report==='line-confirm')return {date,lineConfirm:1000}
    if(filter?.report!=='quality')return {date,rows:[],hours:[]}
    window.qualityReads.push({date,force})
    if(date!=='2027-01-02'&&hold)await gate
    const model={label:'S741',output:1000,ng:20,scrapCount:1,rate:2,scrap:.1}
    return {date,quality:{date,basis:'ng/output',output:1000,ng:20,matchedNg:20,scrapCount:1,rate:2,scrap:.1,mtdRate:2,previousRate:null,
     rows:[{line:'L1',label:'L1',output:1000,ng:20,matchedNg:20,scrapCount:1,rate:2,goal:3}],models:[model],teams:[{label:'A',rate:2},{label:'C',rate:2}],
     items:[{model:'S741',line:'L1',output:1000,ng:20,scrapCount:1}],defectGroups:[{label:'NG',ng:20}],daily:dates(date.slice(0,8)+'01',date).map(d=>({date:d,output:1000,ng:20,rate:2,scrap:.1}))}}
   }
   openDashboard('quality-test',read,{rows:[],operationsReports:['quality']},()=>{},()=>65,()=>null,false)
   operationsDay='2027-01-02';window.go(3)
  })
  await p.locator('.opsLiveOutput .cards strong').first().waitFor()
  assert.equal(await p.locator('.opsLiveOutput .cards strong').first().textContent(),'1.000 EA')
  assert.equal(await p.evaluate(()=>window.qualityReads[0].force),false)
  const trend=p.locator('.qualityTrend').first()
  await trend.scrollIntoViewIfNeeded()
  await p.waitForFunction(()=>{const el=document.querySelector('.qualityTrend .scroll');return el&&el.scrollWidth-el.clientWidth-el.scrollLeft<5})
  assert.equal(await p.locator('.qualityTrend>.zoomBtn').count(),0)
  const heat=p.locator('.qualityModelHeat')
  assert.ok(await heat.locator('th').filter({hasText:'S741'}).count())
  assert.match(await heat.textContent(),/2 %/)
  assert.equal(await heat.locator('tr').first().locator('th').count(),32)
  const before=await p.locator('.opsLiveOutput .opGrid').count()
  await p.evaluate(()=>window.releaseQualityHistory())
  await p.getByText(/Đã tải 31\/31 ngày/).waitFor()
  assert.equal(await p.locator('.opsLiveOutput .opGrid').count(),before)
  assert.equal(await p.locator('.qualityTrend>.zoomBtn').count(),0)

  if(process.env.CHECK_TASK_TV&&width===1440)await require('./check-task-tv.cjs')(p,'quality')
  const cells=await heat.locator('tr').nth(1).locator('td').allTextContents()
  assert.ok(cells.every(v=>v==='2 %'))
  assert.equal(cells.length,31)
  assert.equal(await heat.locator('[data-date]').first().getAttribute('data-date'),'2026-12-03')
  // The displayed calendar belongs to the selected date, not the current month.
  await p.locator('.opsLiveToolbar input[type=date]').fill('2026-11-19')
  await p.locator('.opsLiveToolbar input[type=date]').dispatchEvent('change')
  await p.getByText(/21\/10\/2026 – 19\/11\/2026/).waitFor()
  assert.equal(await p.locator('.qualityModelHeat tr').first().locator('th').count(),31)
  await p.getByText(/Đã tải 30\/30 ngày/).waitFor()
  assert.equal(await p.locator('.qualityModelHeat tr').nth(1).locator('td').last().textContent(),'2 %')
  assert.deepEqual(errors,[])
  console.log('PASS Quality',width)
  await p.close()
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
