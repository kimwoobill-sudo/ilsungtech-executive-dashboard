const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:950}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-12-21T12:00:00Z']))}static now(){return RealDate.parse('2026-12-21T12:00:00Z')}}})
  await page.route('**/app.js*',r=>r.fulfill({body:''}))
  await page.goto(process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:8142/')
  await page.evaluate(()=>{
   window.qualityCalls=[];window.qualityActive=0;window.qualityPeak=0
   let release,hold=true;const gate=new Promise(resolve=>release=resolve)
   window.releaseQuality=()=>{hold=false;release()}
   const read=async(date,force,filter)=>{
    if(filter?.report==='quality'){
     window.qualityCalls.push(date);window.qualityActive++;window.qualityPeak=Math.max(window.qualityPeak,window.qualityActive)
     if(date!=='2026-12-21'&&hold)await gate
     const first=day(date,-6),daily=dates(first,date).filter(d=>d>='2026-12-01').map(d=>({date:d,ng:+d.slice(-2),output:(+d.slice(-2)+1)*100,rate:100*(+d.slice(-2))/((+d.slice(-2)+1)*100)}))
     window.qualityActive--
     return {date,quality:{date,...daily.at(-1),goal:3,daily}}
    }
    if(filter?.report==='line-confirm')return {date,lineConfirm:2000}
    if(filter?.report==='forecast')return {date,forecast:null}
    if(filter?.report==='revenue')return {date,revenue:{amount:100000,qty:100,missing:0,models:[],daily:[{date,amount:100000}]}}
    return {date,shift:filter?.shift||'All',team:filter?.shift==='Day'?'A':filter?.shift==='Night'?'C':'All',kpi:{output:1000,eff_st:80},rows:[],hours:[]}
   }
   openDashboard('oqc-loading',read,{rows:[],operationsReports:['quality']},()=>{},()=>65,()=>null,false)
  })
  const panel=page.locator('article[data-index="5"]')
  await panel.scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>{const c=document.querySelector('article[data-index="5"] canvas');return c&&Chart.getChart(c)?.data.datasets[0].data.some(Number.isFinite)})
  assert.match(await panel.locator('.tnote').textContent(),/Đang bổ sung lịch sử/)
  assert.ok(await page.evaluate(()=>window.qualityCalls.length<=3))
  await page.evaluate(()=>window.releaseQuality())
  await page.waitForFunction(()=>{const n=document.querySelector('article[data-index="5"] .tnote');return n&&!n.textContent.includes('Đang bổ sung')})
  const result=await page.evaluate(()=>{
   const c=Chart.getChart(document.querySelector('article[data-index="5"] canvas'))
   const expected=board?Object.values(dates('2026-12-01','2026-12-21').reduce((m,d)=>{(m[wk(d)]??=[]).push(d);return m},{})).map(ds=>100*sum(ds.map(d=>+d.slice(-2)))/sum(ds.map(d=>(+d.slice(-2)+1)*100))):[]
   return {values:c.data.datasets[0].data,expected,calls:window.qualityCalls,peak:window.qualityPeak}
  })
  assert.deepEqual(result.values,result.expected)
  assert.ok(result.calls.length<=7,'Use returned history instead of one request per day')
  assert.equal(new Set(result.calls).size,result.calls.length)
  assert.ok(result.peak<=2)
  assert.deepEqual(errors,[])
  console.log('PASS OQC progressive loading',width,result.calls.length+' calls')
  await page.close()
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
