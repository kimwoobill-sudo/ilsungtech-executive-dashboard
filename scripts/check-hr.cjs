const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:950}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**/*',r=>r.request().url().endsWith('/auth/v1/settings')?r.fulfill({json:{external:{google:false}}}):r.abort())
 await p.goto('http://localhost:8141/')
 await p.waitForFunction(()=>typeof window.mountOperationsLive==='function')
 await p.evaluate(()=>{
 const read=async date=>({date,manpower:{date,scopeLabel:'Ca A + HC',rows:[{department:'PROD',type:'CT',shift:'Day',working:80,off:20}],working:80,off:20,active:100,target:90,attendance:80,structure:[{type:'CT',active:384},{type:'TV',active:272},{type:'TVNH',active:194},{type:'SV',active:77}],staffing:[{date,department:'PROD',working:80,target:90}]}})
 window.openDashboard('hr-test',read,{rows:[],operationsReports:['manpower']},()=>{},()=>65,()=>null,false)
 operationsDay="2027-01-02";window.go(5)
 })
 await p.getByRole('heading',{name:'Heatmap tỷ lệ đi làm theo bộ phận'}).waitFor()
 assert.equal(await p.locator('.hrHeatScroll tr').first().locator('th').nth(1).textContent(),'03/12')
 assert.equal(await p.locator('.hrHeatScroll tr').first().locator('th').last().textContent(),'02/01')

 if(process.env.CHECK_TASK_TV&&width===1440)await require('./check-task-tv.cjs')(p,'hr')
 await p.waitForTimeout(500)
 assert.equal(await p.locator('.hrGrid canvas').count(),7)
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 if(process.env.HR_CAPTURE)await p.locator('.hrGrid article').nth(2).screenshot({path:'/tmp/hr-'+width+'.png'})
 const checks=await p.evaluate(()=>{
 const all=[...document.querySelectorAll('.hrGrid canvas')].map(el=>Chart.getChart(el))
 const chart=all[2],ctx=chart.ctx,original=ctx.fillText
 const texts=[]
 ctx.fillText=function(text,...args){texts.push(String(text));original.call(this,text,...args)}
 chart.draw()
 const counts=texts.slice()
 texts.length=0
 chart.setDatasetVisibility(2,false)
 chart.update('none')
 const filtered=texts.slice()
 ctx.fillText=original
 chart.setDatasetVisibility(2,true)
 chart.update('none')
 const scroll=document.querySelector('.hrHeatScroll')
 return {counts,filtered,center:all[0].options.hrCenter,gap:all[1].options.hrCenter,axis:all[5].options.indexAxis,sticky:getComputedStyle(scroll.querySelector('th')).position,end:scroll.scrollLeft>=scroll.scrollWidth-scroll.clientWidth-2}
 })
 for(const count of ['927','384','272','194','77'])assert.ok(checks.counts.includes(count),count)
 assert.ok(checks.filtered.includes('733'))
 assert.ok(!checks.filtered.includes('927'))
 assert.equal(checks.center,'80 %')
 assert.equal(checks.gap,'Thiếu 10')
 assert.equal(checks.axis,'y')
 assert.equal(checks.sticky,'sticky')
 assert.ok(checks.end)
 const axis=()=>p.evaluate(()=>Chart.getChart(document.querySelectorAll('.hrGrid canvas')[3]).options.scales.y.min)
 assert.equal(await axis(),75)
 await p.getByRole('button',{name:'Xem đủ 0–100%',exact:true}).first().click()
 assert.equal(await axis(),0)
 await p.getByRole('button',{name:'Phóng vùng dữ liệu',exact:true}).click()
 assert.equal(await axis(),75)
 assert.deepEqual(errors,[])
 console.log('PASS HR',width)
 await p.close()
 }}finally{await browser.close()}
})()
