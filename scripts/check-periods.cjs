const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:1650}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/app.js*',r=>r.fulfill({body:''}))
  await p.goto('http://localhost:8141/')
  await p.evaluate(()=>{
   const read=async(date,force,{shift,report}={})=>{
    if(report==='manpower'){
     if(window.denied)throw Object.assign(Error(),{status:403})
     if(new Date(date).getUTCDay()===0)throw Object.assign(Error(),{status:502})
     if(new Date(date).getUTCDay()===6)return {date,manpower:{date,structure:[]}}
    }
    const structure=['CT','Other','TVNH','SV'].map((type,i)=>({type,active:100*(i+1)}))
    const quality={date,ng:72,output:1000,rate:7.2,mtdRate:7.2}
    if(report)return {date,quality,manpower:{date,structure},lineConfirm:120,revenue:{amount:0,models:[],daily:[]}}
    return {date,shift,team:shift==='Day'?'C':'A',kpi:{output:100,eff_st:{Day:51,Night:63,All:59}[shift]}}
   }
   openDashboard('fixture',read,{rows:[],operationsReports:['quality','manpower']},()=>{},()=>60,()=>0,false)
  })
  await p.locator('.tbar input').fill('2025-12-17')
  for(const [period,n] of [[2,5],[1,7],[0,1],[3,12]]){
   await p.locator('[data-period="'+period+'"]').click()
   await p.waitForFunction(()=>document.querySelectorAll('[data-index="2"] canvas,[data-index="3"] canvas,[data-index="4"] canvas,[data-index="5"] canvas').length===4,null,{timeout:4000})
   const charts=await p.evaluate(()=>[2,3,4,5].map(i=>{
    const {labels,datasets}=Chart.getChart(document.querySelector('[data-index="'+i+'"] canvas')).data
    return [labels,datasets.map(d=>d.data[0])]
   }))
   assert.equal(charts[0][0].length,n)
   for(const [labels] of charts)assert.deepEqual(labels,charts[0][0])
   if(period===2){
    assert.deepEqual(charts[0][0],['W49','W50','W51','W52','W01'])
    assert.deepEqual(charts[0][1],[840,700])
    await p.locator('[data-index="4"] button').click({timeout:1500})
    assert.match(await p.locator('#pop').innerText(),/05\/12\/2025/)
    await p.keyboard.press('Escape')
    assert.match(await p.locator('[data-index="4"] .tnote').innerText(),/30%/)
   }
   assert.deepEqual(charts[1][1].slice(0,3),[63,51,59])
   assert.deepEqual(charts[2][1],[100,200,300,400])
   assert.deepEqual(charts[3][1],[7.2])
   assert.equal(await p.evaluate(()=>Chart.getChart(document.querySelector('[data-index="5"] canvas')).scales.y.min),0)
  }
  await p.evaluate(()=>{window.denied=true;draw()})
  await p.waitForFunction(()=>document.querySelector('[data-index="4"]').innerText.includes('403'),null,{timeout:3000})
  assert.deepEqual(errors,[])
  console.log('PASS periods')
 }finally{await browser.close()}
})()
