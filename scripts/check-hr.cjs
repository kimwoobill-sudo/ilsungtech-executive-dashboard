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
 const read=async date=>({date,manpower:{date,scopeLabel:'Ca A + HC',rows:[{department:'PROD',type:'CT',shift:'Day',working:80,off:20}],working:80,off:20,active:100,target:90,attendance:80,structure:[{type:'CT',active:100}],staffing:[{date,department:'PROD',working:80,target:90}]}})
 window.openDashboard('hr-test',read,{rows:[],operationsReports:['manpower']},()=>{},()=>65,()=>null,false)
 window.go(5)
 })
 await p.getByRole('heading',{name:'Heatmap tỷ lệ đi làm theo bộ phận'}).waitFor()
 await p.waitForTimeout(500)
 assert.equal(await p.locator('.hrGrid canvas').count(),6)
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 const checks=await p.evaluate(()=>{
 const all=[...document.querySelectorAll('.hrGrid canvas')].map(el=>Chart.getChart(el))
 const scroll=document.querySelector('.hrHeatScroll')
 return {center:all[0].options.hrCenter,gap:all[1].options.hrCenter,axis:all[4].options.indexAxis,sticky:getComputedStyle(scroll.querySelector('th')).position,end:scroll.scrollLeft>=scroll.scrollWidth-scroll.clientWidth-2}
 })
 assert.equal(checks.center,'80 %')
 assert.equal(checks.gap,'Thiếu 10')
 assert.equal(checks.axis,'y')
 assert.equal(checks.sticky,'sticky')
 assert.ok(checks.end)
 assert.deepEqual(errors,[])
 console.log('PASS HR',width)
 await p.close()
 }}finally{await browser.close()}
})()
