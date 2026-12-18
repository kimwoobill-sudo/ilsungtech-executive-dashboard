// Optional Chromium integration check against a locally served development build.
// Uses fake auth settings and injected report fixtures; never signs in or calls ERP.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']})
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'})
   page.setDefaultTimeout(5000)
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
     if(filter.report==='quality')return {date,quality:{date,goal:.3,mtdRate:.21,previousRate:.4,priorMtdRate:.29,models:[{label:'A',rate:.4,previous:.2}],hours:[{label:'08h',rate:.2,previous:.27}],scrapModels:[{label:'A',rate:.11,previous:.09}],daily:[{date,rate:1,scrap:.11}],rows:[{line:'Line Đỏ',inspected:100,defective:1},{line:'Line B',inspected:0,defective:0}]}}
     if(filter.report==='pending')return {date,pending:{date,start:date.slice(0,8)+'01',currency:'USD',currencyConfirmed:true,ea:{current:3200,opening:2700,issued:700,reduced:200,forecast:3500},lossModels:[{label:'A',rate:.2,previous:.5}],totals:{current:1200,opening:1000,issued:300,saving:100,adjust:0,offset:0},codes:[{code:'<img src=x onerror=alert(1)>',name:'Test part',kind:'Material',models:'M1',remaining:0,qty:0},{code:'REAR-A',name:'Rear assembly',kind:'Rear',models:'M2',remaining:1200,qty:3200,unit:'EA',plans:[],idle:40},{code:'MAT-B',name:'Vật liệu nhỏ',kind:'Material',models:'M3',remaining:0,qty:0}],trend:[{from:date.slice(0,8)+'01',to:date,current:null,issued:300}],warning:null}}
     return {date,manpower:{date,tenure:[{type:'CT',buckets:[1,2,0,1,8]}],hires:[{type:'CT',today:0,week:1,month:2}],staffing:[{date,department:'Assembly',target:10,working:8}],working:10,off:2,active:12,target:null,attendance:100*10/12,rows:[{department:'Assembly',type:'CT',shift:'Day',working:8,off:2},{department:'Packing',type:'CT',shift:'Night',working:2,off:0}],warning:'Không tải được định biên từ NextERP; không tính thiếu hụt.'}}
    }
    const localDate=new Date(Date.now()-3600000).toISOString().slice(0,10)
    window.testRead=read
    window.testLocalCost=JSON.stringify({['ops1:'+localDate+':LOCAL-ONLY']:[1,2,1,0],['ops0:'+localDate+':Line Một']:[1000,4,.5],['ops0:'+localDate+':Line Hai']:[2000,0,1.2],['ops0:'+localDate+':Line Ba']:[1000,1,.2],['quality:'+localDate+':Line Chỉ tỷ lệ']:[.2,-1]})
    localStorage.setItem('ils.executive.smoke-only.cost',window.testLocalCost)
    window.openDashboard('smoke-only',read,{rows:[],operationsReports:['quality','pending','manpower']},()=>{},()=>65,()=>null,false)
   })
   assert.equal(await page.evaluate(()=>window.testCalls.length),1)
   assert.doesNotMatch(await page.locator('#app').textContent(),/LOCAL-ONLY|Nhập trên trình duyệt/)
   const shot=async name=>{
    if(!process.env.DASHBOARD_SCREENSHOT_DIR)return
    await page.evaluate(()=>{
     const tag=document.createElement('div')
     tag.id='fixtureLabel';tag.style='position:fixed;bottom:0;right:0;z-index:9999;background:#123778;color:white;padding:8px 14px;font:600 13px sans-serif'
     tag.textContent='BẢN PHÁT TRIỂN · DỮ LIỆU GIẢ LẬP';document.body.append(tag)
    })
    await page.screenshot({path:path.join(process.env.DASHBOARD_SCREENSHOT_DIR,name+'-'+width+'.jpg'),quality:84,fullPage:true})
    await page.locator('#fixtureLabel').evaluate(el=>el.remove())
   }
   await page.locator('#operationsLiveReport').getByText('0 USD',{exact:true}).first().waitFor()
   assert.equal(await page.locator('#operationsLiveReport img').count(),0)
   await page.locator('#operationsLiveReport').getByText('<img src=x onerror=alert(1)>',{exact:true}).waitFor()
   const search=page.getByRole('searchbox',{name:'Tìm trong báo cáo'})
   const sort=page.getByRole('combobox',{name:'Sắp xếp'})
   await sort.selectOption('desc')
   assert.equal(await page.locator('#operationsLiveReport tbody').last().locator('td').first().textContent(),'REAR-A')
   await search.fill('vat lieu')
   await search.blur()
   await page.evaluate(()=>refreshOperations(Date.now()+301000))
   assert.equal(await page.evaluate(()=>window.testCalls.length),1)
   assert.equal(await search.inputValue(),'vat lieu')
   const subtotal=page.locator('.opsLiveSubtotal')
   assert.match(await subtotal.textContent(),/Tồn theo mã 0 USD/)
   assert.equal(await page.locator('#operationsLiveReport tbody').last().locator('tr').count(),1)
   await page.getByRole('combobox',{name:'Loại vật tư'}).selectOption('Rear')
   await page.getByText('Không có kết quả phù hợp',{exact:true}).waitFor()
   await search.fill('')
   await page.locator('#operationsLiveReport tbody').last().getByText('REAR-A',{exact:true}).waitFor()
   await page.getByRole('combobox',{name:'Loại vật tư'}).selectOption('')
   await sort.selectOption('')
   await search.fill('Rear')
   await shot('pending')
   await search.fill('')
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await page.locator('#operationsLiveReport h2').first().click()
   await page.evaluate(()=>refreshOperations(Date.now()+301000))
   assert.equal(await page.evaluate(()=>window.testCalls.length),2)
   // Changing date fetches automatically.
   await page.locator('#operationsLiveReport input[type=date]').fill('2026-01-15')
   await page.locator('#operationsLiveReport').getByText('NextERP · 2026-01-01 → 2026-01-15 · USD',{exact:true}).waitFor()
   await page.getByRole('button',{name:'Nhân lực',exact:true}).click()
   if(width<850){
    const visible=await page.locator('nav [aria-current=page]').evaluate(el=>{const a=el.getBoundingClientRect(),b=el.parentElement.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1})
    assert.equal(visible,true)
   }
   await page.locator('#operationsLiveReport').getByText('Không tải được định biên từ NextERP; không tính thiếu hụt.',{exact:true}).waitFor()
   assert.equal(await page.locator('#operationsLiveReport input[type=date]').inputValue(),'2026-01-15')
   await page.getByRole('combobox',{name:'Ca làm việc'}).selectOption('Night')
   assert.equal(await page.locator('#operationsLiveReport tbody').last().locator('tr').count(),1)
   await page.locator('#operationsLiveReport tbody').last().getByText('Packing',{exact:true}).waitFor()
   assert.match(await subtotal.textContent(),/Có mặt 2 · Nghỉ 0 · Tỷ lệ có mặt 100 %/)
   await page.getByRole('combobox',{name:'Ca làm việc'}).selectOption('')
   assert.equal(await subtotal.isVisible(),false)
   await shot('people')
   await page.evaluate(()=>window.testFailure=true)
   await page.locator('#operationsLiveReport').getByRole('button',{name:'Cập nhật'}).click()
   await page.locator('#operationsLiveReport [role=status]').filter({hasText:'Không tải được báo cáo'}).waitFor()
   assert.equal(await page.locator('#operationsLiveReport table').count(),0)
   await page.evaluate(()=>window.testFailure=false)
   await page.getByRole('button',{name:'Chất lượng',exact:true}).click()
   await page.locator('#operationsLiveReport[data-state=ready]').waitFor()
   assert.equal(await page.locator('#operationsLiveReport input[type=date]').inputValue(),'2026-01-15')
   assert.match(await page.locator('#operationsLiveReport').textContent(),/1 line vượt ngưỡng/)

   await page.getByRole('combobox',{name:'Trạng thái kiểm'}).selectOption('Chưa kiểm')
   assert.match(await subtotal.textContent(),/SL kiểm 0 · SL lỗi 0 · OQC —/)
   await page.getByRole('button',{name:'Xóa bộ lọc'}).click()
   await search.fill('do')
   assert.equal(await page.locator('.opsDetails tbody tr').count(),1)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   const {nativeQuality}=await import('../supabase/functions/production/oqc.mjs')
   const day='2026-01-15'
   const rows=['Alpha','Beta','Gamma'].map((model,i)=>({date:day,team:i?'C':'A',line:'L0'+(i+1),model,output:1000,ng:[20,60,40][i],target:5,scrap:i+3,match_status:'matched'}))
   const trend=Array.from({length:14},(_,i)=>({key:'2026-01-'+String(i+2).padStart(2,'0'),ng:i===13?120:90+7*(i%5),out:3000,scrap:6+i%4,has:true}))
   trend[13].by_group={'Ngoại quan':70,'Lắp ráp':50}
   const previous={ng:104,mng:100,out:3000,scrap:6,by_line:{L01:{ng:24,out:1000},L02:{ng:50,out:1000},L03:{ng:30,out:1000}}}
   const quality=nativeQuality({period:'day',from_date:day,to_date:day,rows,targets_available:true,trend,previous,previous_from:'2026-01-14',previous_to:'2026-01-14',hourly:[{key:'08-09',out:1600,ng:64},{key:'09-10',out:1400,ng:56}]},day)
   await page.evaluate(q=>{
    window.openDashboard('smoke-only',async date=>({date,quality:q}),{rows:[],operationsReports:['quality']},()=>{},()=>65,()=>null,false)
    window.go(3)
   },quality)
   await page.locator('#operationsLiveReport[data-state=ready]').waitFor()
   assert.match(await page.locator('.opsLiveOutput').textContent(),/120 \/ 120 lượt lỗi khớp sản lượng/)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await shot('quality')
   await page.getByRole('combobox',{name:'Ca sản xuất'}).selectOption('C')
   assert.match(await subtotal.textContent(),/Output 2.000 EA · Lượt lỗi 100 · OQC 5 %/)
   await search.fill('Gamma')
   assert.match(await subtotal.textContent(),/Output 1.000 EA · Lượt lỗi 40/)
   await page.getByRole('combobox',{name:'Chỉ số xu hướng'}).selectOption('1')
   assert.deepEqual(errors,[])
   await page.evaluate(()=>{window.openDashboard('smoke-only',window.testRead,{rows:[],operationsReports:['quality','pending','manpower']},()=>{},()=>65,()=>null,true);window.go(6)})
   assert.doesNotMatch(await page.locator('#tabs').textContent(),/OQC|Pending Loss|Nhân lực|Tỷ lệ theo line/)
   await page.getByRole('button',{name:'Kế hoạch & doanh thu',exact:true}).click()
   assert.equal(await page.locator('#monthlySetup form[data-key^=goals] input').count(),2)
   assert.equal(await page.evaluate(()=>localStorage.getItem('ils.executive.smoke-only.cost')===window.testLocalCost),true)
   await page.evaluate(()=>window.lockDashboard())
   assert.equal(await page.locator('body.locked').count(),1)
   await page.evaluate(()=>{window.openDashboard('second-viewer',window.testRead,{rows:[],operationsReports:['quality','pending','manpower']},()=>{},()=>65,()=>null,false);window.go(4)})
   assert.equal(await page.locator('#operationsLiveReport input[type=date]').evaluate(el=>el.value===el.max),true)
   await page.evaluate(()=>window.lockDashboard())
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS: NextERP-only views',width)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
