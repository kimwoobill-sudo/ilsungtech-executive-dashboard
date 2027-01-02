// Local build only. All remote requests are intercepted, including Auth.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const url=new URL(process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:3000/')
 assert.ok(['localhost','127.0.0.1'].includes(url.hostname))
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  for(const width of [1440,390,320,430]){
   const page=await browser.newPage({viewport:{width,height:980},reducedMotion:'reduce'})
   page.setDefaultTimeout(4500)
   const errors=[],revenueRequests=[]
   page.on('pageerror',e=>errors.push(e.message))
   let reads=0
   await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.origin===url.origin)return route.continue()
    const send=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
    if(u.pathname==='/auth/v1/user')return send({id:'fixture'})
    if(u.pathname!=='/functions/v1/production')return route.abort()
    const date=u.searchParams.get('date')
    if(u.searchParams.get('report')==='auto'){
     const week=u.searchParams.get('scope')==='week'
     if(!week)reads++
     return send({date,auto:{start:week?new Date(Date.parse(date)-518400000).toISOString().slice(0,10):date.slice(0,8)+'01',end:date,standards:[{date,line:'Line 4',model:'AutoModel',uph:1000,minutes:600}],rows:[{date,line:'Line 4',model:'AutoModel',output:7775+reads,target:10000,po:'PO1',plan:'MFG-PP-2026-00602',revenue:100},{date,line:'Chưa gán Routing',masterLine:'ILS_BLOCK3C EXP',po:'TEST02',plan:'MFG-PP-2026-00602',model:'EXP',output:5607,target:6000}]}})
    }
    if(u.searchParams.get('report')==='revenue'){
     revenueRequests.push(date)
     const amount=Number(date.slice(-2))*1000000
     return send({date,revenue:{amount,qty:1000,missing:0,models:[],daily:[{date,amount}]}})
    }
    if(u.searchParams.get('report')==='line-confirm')return send({date,lineConfirm:12000,lineConfirmByShift:{A:7000,C:5000}})
    if(u.searchParams.get('report')==='forecast')return send({date,forecast:{total:84000,days:Array.from({length:7},(_,i)=>({day:new Date(Date.parse(date)-i*86400000).toISOString().slice(0,10),qty:12000}))}})
    const line=u.searchParams.get('line'),model=u.searchParams.get('model'),shift=u.searchParams.get('shift')||'All'
    const current=date===new Date(Date.now()-3600000).toISOString().slice(0,10)
    const keep=h=>shift==='All'||(Number(h.label.slice(0,2))<20?'Day':'Night')===shift
    if(line||model){
     const name=line||(model==='A'?'L01':'L02'),day=name==='L01'?(current?4000:4300):(current?3500:3200),total=name==='L01'?5100:3900
     const hours=[{label:'08:00',output:day},{label:'20:00',output:total-day}].filter(keep),output=hours.reduce((n,r)=>n+r.output,0)
     return send({date,version:2,shift,rows:[{line:name,model:name==='L01'?'A':'B',output}],hours,kpi:{output}})
    }
    const hours=[1000,1800,2200,2500,1500].map((output,i)=>({label:String(i===4?20:i+8).padStart(2,'0')+':00',output,eff_st:84})).filter(keep)
    const rows=[{line:'L01',model:'A',output:shift==='Day'?(current?4000:4300):shift==='Night'?(current?1100:800):5100},{line:'L02',model:'B',output:shift==='Day'?(current?3500:3200):shift==='Night'?(current?400:700):3900}]
    return send({date,forecastAvailable:true,version:2,shift,rows,hours,kpi:{output:hours.reduce((n,r)=>n+r.output,0),target:12000,eff_st:shift==='Night'?70:84,lines_running:2,models_running:2,last_update:date+' 13:00'}})
   })
   await page.addInitScript(()=>{
    sessionStorage.setItem('ils-executive',JSON.stringify({access_token:'fixture',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'fixture'}}))
    const d=new Date(Date.now()-3600000).toISOString().slice(0,10)
    const db={'ops0:2019-12-31:L01':[100,0,0]}
    for(const [name,row] of Object.entries({'Line A':[2000,3,.45],'Line B':[4000,18,1.2],'Line C':[3000,6,.65],'Line D':[5000,10,.3]}))db['ops0:'+d+':'+name]=row
    for(const [name,row] of Object.entries({'Lắp ráp':[70,70,64],'Đóng gói':[25,29,28],'Kiểm tra':[18,18,17]}))db['ops2:'+d+':'+name]=row
    db['ops1:'+d+':Vật tư A']=[10,4,6,0]
    db['ops1:'+d+':M-02']=[12,0,2,Math.floor(Date.parse(d)/86400000)-1]
    localStorage.setItem('ils.executive.fixture.cost',JSON.stringify(db))
   })

   await page.clock.install()
   await page.goto(url.href+'#production-auto')
   const panel=page.locator('#autoPlan')
   page.on('pageerror',e=>console.log(e.message))
   await panel.locator('#routingAudit summary').click()
   assert.match(await panel.locator('#routingAudit').innerText(),/ILS_BLOCK3C EXP/)
   assert.match(await panel.locator('#routingAudit').innerText(),/TEST02/)
   assert.match(await panel.locator('#dailyProgress').innerText(),/Sản lượng từ 08h: —/)
   assert.match(await panel.locator('.cards').innerText(),/Loại 5.607 EA/)
   await panel.locator('#month svg').waitFor()
   if(process.env.CHECK_TASK_TV&&width===1440)await require('./check-task-tv.cjs')(page,'auto')

   assert.equal(await panel.locator('.cards article').count(),4)
   assert.equal(await panel.locator('.cards strong').first().innerText(),'13.383')
   assert.equal(await panel.locator('.cards strong').last().innerText(),'13.383')
   assert.equal(await panel.locator('.cards strong').nth(1).innerText(),'77,8%')
   assert.match(await panel.locator('#lines').innerText(),/Line 4/)
   assert.match(await panel.locator('#models').innerText(),/AutoModel/)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await page.clock.fastForward(61000)
   await panel.getByText('13.384',{exact:true}).first().waitFor()
   await page.locator('#tabs button').last().click()
   await page.clock.fastForward(61000)
   assert.equal(reads,2)
   await page.evaluate(()=>go(2))
   await page.locator('#live #dailyProgress progress').waitFor()
   assert.equal(await page.locator('#live .cards strong').first().innerText(),'9.000')
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS',width)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
