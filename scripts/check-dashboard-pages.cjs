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
   await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.origin===url.origin)return route.continue()
    const send=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
    if(u.pathname==='/auth/v1/user')return send({id:'fixture'})
    if(u.pathname!=='/functions/v1/production')return route.abort()
    const date=u.searchParams.get('date')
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
   await page.goto(url.href+'#top')
   const shot=async name=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow')
    if(!process.env.DASHBOARD_SCREENSHOT_DIR)return
    await page.evaluate(()=>{
     const tag=document.createElement('div')
     tag.id='fixtureLabel';tag.style='position:fixed;bottom:0;right:0;z-index:9999;background:#123778;color:white;padding:8px 14px;font:600 13px sans-serif'
     tag.textContent='BẢN PHÁT TRIỂN · DỮ LIỆU GIẢ LẬP';document.body.append(tag)
    })
    await page.screenshot({path:path.join(process.env.DASHBOARD_SCREENSHOT_DIR,name+'-'+width+'.jpg'),quality:86})
    await page.locator('#fixtureLabel').evaluate(el=>el.remove())
   }
   await page.locator('#dailyProgress progress').waitFor()
   assert.match(await page.locator('#dailyProgress').textContent(),/75%.*3\.000 EA.*11:00/)
   assert.equal(await page.locator('#mix,#pairs').count(),0)
   await page.locator('#forecast .weekPair').first().waitFor()
   if(width<600){
    assert.ok(await page.locator('.weekChart').evaluate(el=>el.scrollWidth<=el.clientWidth))
    assert.ok(await page.locator('.weekPair i').first().evaluate(el=>el.getBoundingClientRect().width>20))
    assert.ok(await page.locator('#results article:visible').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)))
   }

   if(process.env.CHECK_TASK_TV){
    const check=require('./check-task-tv.cjs')
    await check(page,'production')
    await page.evaluate(()=>go(8))
    await page.locator('#results .action article').first().waitFor()
    await check(page,'action')
    await page.evaluate(()=>go(9))
    await page.locator('#analysisResult article').first().waitFor()
    await check(page,'analysis')
    await page.evaluate(()=>{admin=true;go(6)})
    await check(page,'admin')
    await page.close()
    break
   }
   await shot('production')
   const tv=async title=>{
    await page.evaluate(()=>startTV())
    assert.ok((await page.locator('#tvTitle').textContent()).includes(title))
    assert.ok(await page.locator('main').isVisible())
    await page.locator('#screen button').last().click()
   }
   await page.locator('#forecast button').nth(7).waitFor()
   await page.locator('.tickerItem').first().waitFor()
   assert.match(await page.locator('.tickerItem').first().textContent(),/Ca A: ▼ L01 −300 EA.*Ca C: ▼ L02 −300 EA/)
   const panel=page.locator('#hour')
   assert.equal(await page.locator('#source').isVisible(),false)
   assert.match(await panel.textContent(),/Line Confirm đến 20:00 · 7.492 EA/)
   await panel.getByText('Ca C',{exact:true}).click()
   await panel.filter({hasText:'Vượt 1.008 EA'}).waitFor()
   assert.match(await panel.textContent(),/1.500 \/ 1.500 EA.*Vượt 1.008 EA/)
   assert.equal(await page.getByLabel('Ca sản xuất').inputValue(),'Night')
   assert.match(await page.locator('#dailyProgress').textContent(),/1.500 \/ 5.000 EA/)
   assert.equal(await page.locator('#results .cards strong').first().textContent(),'1.500')
   assert.equal(await page.locator('#results .cards strong').nth(1).textContent(),'70%')
   await page.locator('#models .pair > span').first().waitFor()
   assert.match(await page.locator('#models .pair > span').first().textContent(),/1.100/)
   assert.match(await page.locator('#lines .pair > span').first().textContent(),/1.100/)
   await panel.getByText('Ca A',{exact:true}).click()
   await panel.filter({hasText:'Vượt 4.861 EA'}).waitFor()
   assert.match(await panel.textContent(),/7.500 \/ 7.500 EA.*Vượt 4.861 EA/)
   assert.equal(await page.getByLabel('Ca sản xuất').inputValue(),'Day')
   assert.match(await page.locator('#dailyProgress').textContent(),/7.500 \/ 7.000 EA/)
   const separated=await panel.locator('svg').evaluate(svg=>[...svg.querySelectorAll('.planLabel')].every(goal=>[...svg.querySelectorAll('text')].filter(t=>t!==goal&&t.getAttribute('x')===goal.getAttribute('x')&&['#164eaa','#008561'].includes(t.getAttribute('fill'))).every(t=>+goal.getAttribute('y')<+t.getAttribute('y')-15)))
   assert.ok(separated,'Line Confirm labels must remain above production labels')
   await page.getByLabel('Ca sản xuất').selectOption('All')
   await page.locator('#dailyProgress').filter({hasText:'9.000 / 12.000 EA'}).waitFor()
   assert.equal(await page.locator('#results .cards strong').first().textContent(),'9.000')
   assert.equal(await panel.locator('polyline[stroke="#dc7414"]').count(),1)
   const heatScroll=page.locator('#stHeat .scroll')
   await heatScroll.scrollIntoViewIfNeeded()
   await heatScroll.locator('tr').nth(1).locator('th').waitFor()
   const fixedLine=await heatScroll.evaluate(scroll=>{
    const name=scroll.querySelector('tr:nth-child(2) th'),cell=scroll.querySelector('tr:nth-child(2) td')
    const before=name.getBoundingClientRect().x,cellBefore=cell.getBoundingClientRect().x
    scroll.scrollLeft=260
    return {offset:scroll.scrollLeft,lineMovement:Math.abs(name.getBoundingClientRect().x-before),cellMovement:cellBefore-cell.getBoundingClientRect().x,position:getComputedStyle(name).position}
   })
   assert.ok(fixedLine.offset>0)
   assert.ok(fixedLine.lineMovement<=5)
   assert.ok(fixedLine.cellMovement>100)
   assert.equal(fixedLine.position,'sticky')
   await tv('Sản xuất')
   assert.equal(await panel.locator('[aria-pressed=true]').textContent(),'2 ca')
   for(const i of [3,4,5]){
    await page.evaluate(i=>window.go(i),i)
    await page.getByText('Chưa kết nối nguồn dữ liệu',{exact:true}).waitFor()
    assert.equal(await page.locator('.operationsSources,#opText').count(),0)
    assert.doesNotMatch(await page.locator('#app').textContent(),/Line A|Vật tư A|Lắp ráp|Nhập dữ liệu/)
    await tv(['Chất lượng','Pending Loss','Nhân sự'][i-3])
    if(i===3)await shot('quality-empty')
   }
   await page.evaluate(()=>window.go(0))
   await page.locator('#app .tkpis').first().waitFor()
   assert.doesNotMatch(await page.locator('#app .tkpis').first().textContent(),/NaN|undefined/)
   const current=await page.evaluate(()=>today)
   assert.equal(await page.getByLabel('Ngày trong kỳ').inputValue(),current)
   const selected=await page.evaluate(()=>day(today,-2))
   await page.getByLabel('Ngày trong kỳ').fill(selected)
   await page.getByLabel('Ngày trong kỳ').dispatchEvent('change')
   const description=await page.evaluate(d=>range(first(d),d),selected)
   await page.waitForFunction(text=>document.querySelector('.tdate')?.textContent.startsWith(text),description)
   await page.waitForFunction(expected=>document.querySelector('.tkpis strong')?.textContent===money(expected),Number(selected.slice(-2))*1000000)
   assert.ok(revenueRequests.includes(selected),'Month summary must request the selected cutoff')
   await page.locator('[data-period="2"]').click()
   assert.equal(await page.getByLabel('Ngày trong kỳ').inputValue(),current)
   assert.ok((await page.locator('.tdate').textContent()).startsWith(await page.evaluate(()=>range(first(today),today))))
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS',width)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
