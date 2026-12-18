// Optional Chromium integration check against a locally served development build.
// Uses fake auth settings and injected report fixtures; never signs in or calls ERP.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']})
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.route('https://**/*',route=>{
    if(route.request().url().endsWith('/auth/v1/settings'))return route.fulfill({json:{external:{google:true}},headers:{'access-control-allow-origin':'*'}})
    return route.abort()
   })
   await page.goto((process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:3000/')+'#pending')
   await page.getByRole('button',{name:'Đăng nhập với Google',exact:true}).waitFor({state:'visible'})
   await page.waitForFunction(()=>document.querySelector('#live').shadowRoot.querySelector('#login').disabled===false)
   await page.evaluate(()=>{
    window.testCalls=[];window.testFailure=false
    const read=async(date,force,filter)=>{
     window.testCalls.push({date,filter})
     if(window.testFailure)throw Error('fake upstream error')
     if(filter.report==='pending')return {date,pending:{date,start:date.slice(0,8)+'01',currency:'USD',totals:{current:0,opening:0,issued:0,saving:0,adjust:0,offset:0},codes:[{code:'<img src=x onerror=alert(1)>',name:'Test part',kind:'material',models:'M1',remaining:0,qty:0}],warning:null}}
     return {date,manpower:{date,working:8,off:2,active:10,target:null,attendance:80,rows:[{department:'Assembly',type:'CT',shift:'Day',working:8,off:2}],warning:'Không tải được định biên từ NextERP; không tính thiếu hụt.'}}
    }
    const localDate=new Date(Date.now()-3600000).toISOString().slice(0,10)
    window.testLocalCost=JSON.stringify({['ops1:'+localDate+':LOCAL-ONLY']:[1,2,1,0]})
    localStorage.setItem('ils.executive.smoke-only.cost',window.testLocalCost)
    window.openDashboard('smoke-only',read,{rows:[]},()=>{},()=>65,()=>null,false)
   })
   assert.equal(await page.evaluate(()=>window.testCalls.length),0)
   await page.getByText('LOCAL-ONLY',{exact:true}).first().waitFor()
   await page.getByRole('button',{name:'NextERP · Thử nghiệm',exact:true}).click()
   await page.locator('#operationsLiveReport').getByText('0 USD',{exact:true}).first().waitFor()
   assert.equal(await page.locator('#operationsLiveReport img').count(),0)
   await page.locator('#operationsLiveReport').getByText('<img src=x onerror=alert(1)>',{exact:true}).waitFor()
   // Selecting a date clears the old report until an explicit refresh.
   await page.locator('#operationsLiveReport input').fill('2026-01-15')
   await page.locator('#operationsLiveReport').getByRole('button',{name:'Cập nhật'}).click()
   await page.locator('#operationsLiveReport').getByText('NextERP · 2026-01-01 → 2026-01-15 · USD',{exact:true}).waitFor()
   await page.getByRole('button',{name:'Nhân lực',exact:true}).click()
   await page.locator('#operationsLiveReport').getByText('Không tải được định biên từ NextERP; không tính thiếu hụt.',{exact:true}).waitFor()
   if(process.env.DASHBOARD_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.DASHBOARD_SCREENSHOT_DIR,'manpower-'+width+'.png'),fullPage:true})
   await page.evaluate(()=>window.testFailure=true)
   await page.locator('#operationsLiveReport').getByRole('button',{name:'Cập nhật'}).click()
   await page.locator('#operationsLiveReport [role=status]').filter({hasText:'Không tải được báo cáo'}).waitFor()
   assert.equal(await page.locator('#operationsLiveReport table').count(),0)
   await page.getByRole('button',{name:'Nhập trên trình duyệt',exact:true}).click()
   assert.equal(await page.locator('#operationsLiveReport').count(),0)
   assert.equal(await page.evaluate(()=>localStorage.getItem('ils.executive.smoke-only.cost')===window.testLocalCost),true)
   await page.evaluate(()=>window.lockDashboard())
   assert.equal(await page.locator('#operationsLiveReport').count(),0)
   assert.equal(await page.locator('body.locked').count(),1)
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS: operations UI at '+width+'px (mock reports, no live authentication)')
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
