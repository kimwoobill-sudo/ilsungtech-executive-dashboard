const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  p.setDefaultTimeout(5000)
  await p.route('**/app.js*',r=>r.fulfill({body:''}))
  const theme=async id=>assert.equal(await p.locator('html').getAttribute('data-theme'),id)
  for(const reload of [false,true]){
   await p.goto(process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:8141/')
   await p.evaluate(()=>{
    openDashboard('theme-test',async()=>{throw Error('offline')},{rows:[]},()=>{},()=>60,()=>0,false)
    sample=true;draw()
   })
   await theme(reload?'A':'C')
   await p.locator('header .themePicker').selectOption('A')
   await theme('A')
   await p.locator('header .primary').click()
   await theme(reload?'C':'B')
   await p.locator('#screen .themePicker').selectOption('C')
   await theme('C')
   await p.locator('#screen button').last().click()
   await theme('A')
  }
  console.log('PASS independent TV and work preferences')
 }finally{await browser.close()}
})()
