const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:950}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**/*',r=>r.request().url().endsWith('/auth/v1/settings')?r.fulfill({json:{external:{google:false}}}):r.abort())
 await p.goto(process.env.DASHBOARD_TEST_URL||'http://localhost:8141/')
 await p.waitForFunction(()=>typeof window.mountOperationsLive==='function')
 await p.evaluate(()=>{
 window.pendingCalls=[]
 const read=async(date,force,filter)=>{
 if(filter?.report==='pending')window.pendingCalls.push({date,force})
 if(filter?.report==='pending'&&date==='2026-12-02')await new Promise(resolve=>setTimeout(resolve,5000))
 return filter?.report==='revenue'?{date,revenue:{daily:[{date,amount:26200000}]}}:({date,pending:{date,start:date.slice(0,8)+'01',currency:'USD',totals:{opening:100.25,issued:50,saving:30,offset:0,adjust:0,current:120.25},dailyIssued:date.startsWith('2026')?42:50,
 lineDaily:[{date,line:'Line 4A',amount:12.5}],positiveCodes:[{code:'POS-R',kind:'rear',models:'S958',qty:2626,value:25},{code:'POS-V',kind:'vl',models:'S741',qty:876,value:500},{code:'POS-V2',kind:'vl',models:'S958',qty:10000,value:10}],
 codes:Array.from({length:10},(_,i)=>({code:'C'+i,name:'',kind:'rear',models:i===0?'S958, S958 Block 3':'M'+i,opening:10,issued:5,saving:3,adjust:0,remaining:12,qty:2,unit:'EA'})),
 series:Array.from({length:3},(_,i)=>({date:new Date(Date.parse(date)-(2-i)*86400000).toISOString().slice(0,10),issued:50,current:120})),trend:[]}})}
 window.openDashboard('loss-test',read,{rows:[],operationsReports:['pending']},()=>{},()=>65,()=>null,false)
 window.pendingCalls=[];window.fixtureStarted=performance.now();operationsDay="2027-01-02";window.go(4)
 })
 await p.getByRole('heading',{name:'Top 7 mã còn dương',exact:true}).waitFor()
 assert.ok(await p.evaluate(()=>performance.now()-window.fixtureStarted<4000))
 assert.equal(await p.evaluate(()=>window.pendingCalls[0].force),false)
 assert.equal(await p.locator('.opsLiveOutput .cards strong').first().textContent(),'120 USD')
 assert.match(await p.locator('.opsLiveToolbar small').textContent(),/API\/bộ nhớ đệm/)
 const result=await p.evaluate(()=>{
  const canvases=[...document.querySelectorAll('.lossGrid canvas')]
  const pareto=Chart.getChart(canvases.at(-2))
  return {labels:pareto.data.labels,sum:pareto.data.datasets[0].data.reduce((a,b)=>a+b,0),datasets:pareto.data.datasets.length,overflow:document.documentElement.scrollWidth>innerWidth}
 })
 assert.equal(result.labels.length,7)
 assert.equal(result.sum,84)
 assert.equal(result.datasets,1)
 const rear=await p.evaluate(()=>{
  const el=[...document.querySelectorAll('.lossGrid article')].find(el=>el.querySelector('h2')?.textContent==='Pending Rear theo model chính')
  const c=Chart.getChart(el.querySelector('canvas'));return {labels:c.data.labels,total:c.data.datasets[0].data.reduce((a,b)=>a+b,0),quantity:c.options.quantityValues.reduce((a,b)=>a+b,0)}
 })
 assert.ok(rear.labels.includes('S958'))
 assert.ok(!rear.labels.includes('S958 Block 3'))
 assert.equal(rear.total,120)
 assert.equal(rear.quantity,20)
 assert.equal(await p.getByRole('heading',{name:'Loss phát sinh và xử lý giảm',exact:true}).count(),0)
 await p.getByRole('heading',{name:'Cơ cấu Pending Loss · Rear và vật liệu nhỏ',exact:true}).scrollIntoViewIfNeeded()
 await p.getByText('Đã tải 31/31 ngày',{exact:true}).waitFor()

 if(process.env.CHECK_TASK_TV&&width===1440)await require('./check-task-tv.cjs')(p,'loss')
 const trend=await p.locator('.lossGrid canvas').nth(1).evaluate(el=>{
  const {labels,datasets}=Chart.getChart(el).data
  return [labels[0],labels.at(-1),datasets[0].data[0],datasets[0].data.at(-1)]
 })
 assert.deepEqual(trend,['03/12','02/01',42,50])
 assert.equal(await p.locator('.lossHeat tr').first().locator('th').count(),32)
 const top=p.locator('article').filter({has:p.getByRole('heading',{name:'Top 7 mã Pending Loss cao nhất',exact:true})})
 await top.locator('select').selectOption('vl')
 assert.equal(await top.locator('table').count(),0)
 await top.locator('select').selectOption('rear')
 assert.equal(await top.locator('table').count(),0)
 const label=await top.locator('canvas').evaluate(el=>Chart.getChart(el).data.labels[0])
 assert.deepEqual(label,['C0','S958','12 USD'])
 assert.equal(await p.evaluate(()=>Chart.getChart(document.querySelectorAll('.lossGrid canvas')[1]).config.type),'line')
 assert.equal(await p.getByRole('heading',{name:'Heatmap Loss phát sinh theo line và ngày',exact:true}).count(),1)
 assert.equal(await p.getByRole('heading',{name:'Pending Rear theo model chính',exact:true}).count(),1)
 assert.equal(await p.evaluate(()=>Chart.getChart([...document.querySelectorAll('.lossGrid canvas')].at(-1)).data.datasets[0].data[0]),25)
 const positive=p.locator('article').filter({has:p.getByRole('heading',{name:'Top 7 mã còn dương',exact:true})})
 await positive.locator('select').selectOption('vl')
 assert.equal(await positive.locator('canvas').evaluate(el=>Chart.getChart(el).data.datasets[0].data[0]),500)
 assert.match(await p.locator('.lossHeat').textContent(),/Line 4A/)
 assert.match(await p.locator('.lossHeat').textContent(),/13/)
 assert.equal(result.overflow,false)
 assert.deepEqual(errors,[])
 console.log('PASS Loss',width)
 await p.close()
 }}finally{await browser.close()}
})()
