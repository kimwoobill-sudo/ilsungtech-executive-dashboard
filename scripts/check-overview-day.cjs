const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/app.js*',r=>r.fulfill({body:''}))
  await p.goto(process.env.DASHBOARD_TEST_URL||'http://localhost:8141/')
  await p.evaluate(()=>{
   window.pendingAttempts=0;window.pendingDates=[];window.revenueDates=[]
   const read=async(date,force,filter)=>{
    const base={date,shift:filter?.shift||'All',team:filter?.shift==='Day'?'A':filter?.shift==='Night'?'C':'All',rows:[{line:'L1',model:'M1',output:1000}],hours:[{label:'08h',output:1000}],kpi:{output:1000,eff_st:80}}
    if(filter?.report==='pending'){
     window.pendingDates.push(date)
     if(window.failPending)throw Object.assign(Error(),{code:'PENDING_START_DATE',pendingPeriod:{from:date,to:date,period:'day'}})
     if(++window.pendingAttempts===1)throw Error('temporary source failure')
     return {date,pending:{date,currency:'USD',totals:{opening:100,issued:20,saving:5,offset:0,adjust:0,current:115},savingParts:{rework:5}}}
    }
    if(filter?.report==='quality')return {date,quality:{date,rate:1.2,goal:3,ng:12,output:1000,daily:[{date,rate:1.2,ng:12,output:1000}]}}
    if(filter?.report==='line-confirm')return {date,lineConfirm:2000,lineConfirmByShift:{A:1200,C:800}}
    if(filter?.report==='forecast')return {date,forecast:null}
    if(filter?.report==='manpower')return {date,manpower:{date,rows:[]}}
    if(filter?.report==='revenue'){window.revenueDates.push(date);return {date,revenue:{amount:1000000,qty:1000,missing:0,models:[],daily:[{date,amount:1000000}]}}}
    return base
   }
   openDashboard('day-test',read,{rows:[],operationsReports:['quality','pending','manpower']},()=>{},()=>65,()=>null,true)
   data={};const m=today.slice(0,7)
   data[m]=[27,1000000,0,0,10000,10000,10000]
   for(const d of dates(day(first(today),-15),today)){data[d]=[1000,100,100];data[wk(d)]=[1000]}
   saveLocal('cost',data);draw()
  })
  await p.locator('[data-period="0"]').click()
  for(const i of [1,3,5,6]){
   const panel=p.locator('article[data-index="'+i+'"]')
   await panel.scrollIntoViewIfNeeded()
   await p.waitForFunction(i=>{const c=document.querySelector('article[data-index="'+i+'"] canvas');return c&&Chart.getChart(c)},i)
   const result=await panel.locator('canvas').evaluate(el=>{const c=Chart.getChart(el);return {type:c.config.type,labels:c.data.labels.length,values:c.data.datasets.flatMap(d=>d.data)}})
   assert.equal(result.labels,i===6?4:1)
   assert.equal(result.type,'bar')
   assert.ok(result.values.some(v=>Number.isFinite(v)||Array.isArray(v)))
  }
  assert.ok(await p.evaluate(()=>window.pendingAttempts>=2))
  const cutoff=await p.evaluate(()=>day(today,-2))
  await p.getByLabel('Ngày trong kỳ').fill(cutoff)
  await p.getByLabel('Ngày trong kỳ').dispatchEvent('change')
  await p.locator('article[data-index="6"]').scrollIntoViewIfNeeded()
  const pendingToday=await p.evaluate(()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10))
  await p.waitForFunction(date=>document.querySelector('article[data-index="6"] .tnote')?.textContent.includes(short(date)),pendingToday)
  assert.ok((await p.evaluate(()=>window.pendingDates)).every(date=>date===pendingToday))
  assert.ok((await p.evaluate(()=>window.revenueDates)).includes(cutoff))
  assert.match(await p.locator('article[data-index="6"] .tnote').textContent(),/Pending Loss hiện tại/)

  await p.evaluate(()=>{window.failPending=true;resetOverview();draw()})
  await p.locator('article[data-index="6"]').scrollIntoViewIfNeeded()
  await p.getByText(/Mã PENDING_START_DATE/).waitFor()
  assert.match(await p.locator('article[data-index="6"]').textContent(),/Ngày bắt đầu kỳ ERP khác ngày 01/)
  assert.deepEqual(errors,[])
  console.log('PASS Single-day overview',width)
  await p.close()
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
