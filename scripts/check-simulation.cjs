const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:950}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/app.js*',r=>r.fulfill({body:''}))
 await p.goto('http://localhost:8141/')
 await p.evaluate(()=>{
 openDashboard('sim-test',async()=>{throw Error('fixture')},{rows:[]},()=>{},()=>65,()=>null,false)
 page=1;month='2026-12';simMode='forecast';data={}
 data[month]=[27,1000000000,0,0,100000000,100000000,200000000,0,0,0]
 for(const d of dates('2026-11-21','2026-12-31')){data[d]=[10000000,1000000,5000000];data[wk(d)]=[1000000]}
 const rows=dates('2026-12-01','2026-12-31').map(d=>({d,amount:100000000,qty:1000,base:data[d]}))
 ledger={key:ledgerRange().key,rows,bases:new Map(rows.map(r=>[r.d,r.base])),loading:false,missing:0}
 draw()
 })
 await p.getByRole('heading',{name:'Mô phỏng điểm hòa vốn nhà máy',exact:true}).waitFor()

 if(process.env.CHECK_TASK_TV&&width===1440)await require('./check-task-tv.cjs')(p,'simulation')
 assert.equal(await p.locator('#bepFixed').inputValue(),'1')
 assert.equal(await p.locator('#bepFixed').getAttribute('readonly'),'')
 await p.evaluate(()=>{data[month][1]=2540802000;draw()})
 await p.waitForFunction(()=>document.querySelector('#bepFixed')?.value==='2.540802')
 await p.evaluate(()=>{data[month][1]=6000000000;draw()})
 await p.waitForFunction(()=>document.querySelector('#bepFixed')?.value==='6')
 await p.locator('#bepVariable').fill('67')
 assert.match(await p.locator('#bepPlot').textContent(),/18,18/)
 assert.ok(await p.getByRole('heading',{name:'Phân tích doanh thu, chi phí và lợi nhuận',exact:true}).isVisible())
 assert.match(await p.locator('.ledger').textContent(),/W48/)
 assert.equal(await p.locator('.ledger td').filter({hasText:/^0$/}).count(),0)
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 const gaps=await p.evaluate(()=>{
 data['calendar2026-12']=Array.from({length:31},(_,i)=>i+1)
 delete data['2026-12-19'];delete data['2026-12-20']
 return costsFor('2026-12-01','2026-12-21').gaps
 })
 assert.ok(gaps.some(g=>g.includes('19/12/2026')))
 assert.ok(gaps.some(g=>g.includes('20/12/2026')))
 assert.deepEqual(errors,[])
 console.log('PASS Simulation',width)
 await p.close()
 }}finally{await browser.close()}
})()
