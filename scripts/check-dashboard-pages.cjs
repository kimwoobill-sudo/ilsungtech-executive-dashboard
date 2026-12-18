// Local build only. All remote requests are intercepted, including Auth.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const url=new URL(process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:3000/')
 assert.ok(['localhost','127.0.0.1'].includes(url.hostname))
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:980},reducedMotion:'reduce'})
   page.setDefaultTimeout(4500)
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.origin===url.origin)return route.continue()
    const send=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
    if(u.pathname==='/auth/v1/user')return send({id:'fixture'})
    if(u.pathname!=='/functions/v1/production')return route.abort()
    const date=u.searchParams.get('date')
    const rows=[{line:'L01',model:'A',output:5100},{line:'L02',model:'B',output:3900}]
    const hours=[1000,1800,2200,2500,1500].map((output,i)=>({label:String(i+8).padStart(2,'0')+':00',output,eff_st:84}))
    return send({date,version:2,shift:u.searchParams.get('shift')||'All',rows,hours,kpi:{output:9000,target:12000,eff_st:84,lines_running:2,models_running:2,last_update:date+' 13:00'}})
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
   await page.locator('#dailyProgress').waitFor()
   assert.match(await page.locator('#dailyProgress').textContent(),/75%.*3\.000 EA.*11:00/)
   await shot('production')
   await page.evaluate(()=>window.go(3))
   await page.locator('#qualityRows').waitFor()
   assert.equal(await page.locator('.operationsSources').count(),0)
   await shot('quality')
   await page.locator('#qualitySearch').fill('line b')
   assert.match(await page.locator('#qualityCount').textContent(),/OQC nhóm 0,45%/)
   const date=page.locator('.qualityBoard input[type=date]')
   await date.fill('2020-01-01');await date.press('Tab')
   await page.getByText('Chưa ghi nhận chỉ số chất lượng',{exact:true}).waitFor()
   await shot('quality-empty')
   await page.getByRole('button',{name:/Xem ngày gần nhất/}).click()
   assert.equal(await date.inputValue(),'2019-12-31')
   await page.evaluate(()=>window.go(4))
   await shot('pending')
   await page.locator('#opsStatus').selectOption({label:'Quá hạn'})
   assert.match(await page.locator('#opsRows').textContent(),/1 dòng · Tồn 10 EA/)
   await page.locator('#opsStatus').selectOption('')
   await page.locator('#opsQuery').fill('vat tu')
   assert.match(await page.locator('#opsRows').textContent(),/1 dòng · Tồn 8 EA/)
   await page.evaluate(()=>window.go(5))
   assert.match(await page.locator('#app').textContent(),/2 \/ 3 bộ phận thiếu tổng cộng 7 người/)
   await shot('people')
   await page.locator('#opsStatus').selectOption({label:'Thiếu người'})
   assert.match(await page.locator('#opsRows').textContent(),/2 dòng · Có mặt 81 \/ 88/)
   await page.locator('#opsQuery').fill('kiem tra')
   assert.match(await page.locator('#opsRows').textContent(),/1 dòng · Có mặt 17 \/ 18/)
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS',width)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
