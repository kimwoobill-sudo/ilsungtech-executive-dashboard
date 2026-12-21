const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:950}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**/*',r=>r.request().url().endsWith('/auth/v1/settings')?r.fulfill({json:{external:{google:false}}}):r.abort())
 await p.goto('http://localhost:8141/')
 await p.waitForFunction(()=>typeof window.mountOperationsLive==='function')
 await p.evaluate(()=>{
 const read=async(date,force,filter)=>filter?.report==='revenue'?{date,revenue:{daily:[{date,amount:26200000}]}}:({date,pending:{date,start:date.slice(0,8)+'01',currency:'USD',totals:{opening:100,issued:50,saving:30,offset:0,adjust:0,current:120},dailyIssued:50,
 codes:Array.from({length:10},(_,i)=>({code:'C'+i,name:'',kind:'rear',models:'M'+i,opening:10,issued:5,saving:3,adjust:0,remaining:12,qty:2,unit:'EA'})),
 series:[{date,issued:50,current:120}],trend:[]}})
 window.openDashboard('loss-test',read,{rows:[],operationsReports:['pending']},()=>{},()=>65,()=>null,false)
 window.go(4)
 })
 await p.getByRole('heading',{name:'Top 7 mã tồn dương + Others · Theo giá trị',exact:true}).waitFor()
 const result=await p.evaluate(()=>{
  const canvases=[...document.querySelectorAll('.lossGrid canvas')]
  const pareto=Chart.getChart(canvases.at(-1))
  return {labels:pareto.data.labels,sum:pareto.data.datasets[0].data.reduce((a,b)=>a+b,0),percent:pareto.data.datasets[1].data.at(-1),overflow:document.documentElement.scrollWidth>innerWidth}
 })
 assert.equal(result.labels.at(-1),'Others')
 assert.equal(result.labels.length,8)
 assert.equal(result.sum,120)
 assert.equal(result.percent,100)
 assert.equal(await p.evaluate(()=>Chart.getChart(document.querySelectorAll('.lossGrid canvas')[2]).config.type),'line')
 assert.equal(await p.getByRole('heading',{name:'Heatmap Loss phát sinh theo model và ngày',exact:true}).count(),1)
 assert.equal(await p.getByRole('heading',{name:'Pending Rear theo model',exact:true}).count(),1)
 assert.equal(result.overflow,false)
 assert.deepEqual(errors,[])
 console.log('PASS Loss',width)
 await p.close()
 }}finally{await browser.close()}
})()
