// Browser integration with synthetic data. No requests to production.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const url='http://localhost:8141/'
 const versions=[]
 async function device(seed){
  const p=await browser.newPage()
  p.on('dialog',d=>d.accept())
  await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!==new URL(url).origin)return r.abort()
   if(u.pathname.endsWith('/app.js'))return r.fulfill({body:''})
   return r.continue()
  })
  await p.exposeFunction('rpc',args=>{
   if(args.expected!==undefined){
    if(args.expected!==versions.length)throw Error('revision_conflict')
    versions.push(args.snapshot||versions[args.restore_revision-1])
   }
   return {revision:versions.length,payload:versions.at(-1),editor:true,history:versions.map((_,i)=>({revision:i+1,saved_at:new Date().toISOString()}))}
  })
  await p.goto(url)
  await p.evaluate(async seed=>{
   if(seed)localStorage.setItem('ils.executive.test.cost',JSON.stringify({'2026-12':[21,77999,50,40], 'ops0:2026-12-01:old':[1]}))
   openDashboard('test',async()=>{throw Error('offline')},{rows:[]},()=>{},()=>60,()=>0,true,await rpc({}),rpc)
   go(6)
  },seed)
  return p
 }
 const empty=await device(false)
 await empty.evaluate(()=>financeSync.publish())
 assert.equal(versions.length,0)
 const office=await device(true)
 await office.evaluate(()=>financeSync.publish())
 assert.deepEqual(versions[0].cost,{'2026-12':[21,77999,50,40]})
 const home=await device(false)
 assert.match(await home.locator('#register').innerText(),/77,999/)
 await home.evaluate(()=>{saveMonthST('2026-12',71);return financeSync.publish()})
 assert.equal(versions[1].cost['goals2026-12'][0],71)
 await office.evaluate(()=>{saveMonthST('2026-12',62);return financeSync.publish()})
 assert.equal(versions.length,2)
 assert.ok(await office.evaluate(()=>localStorage.getItem('ils.executive.test.financeDraft')))
 assert.ok(await office.evaluate(()=>localStorage.getItem('ils.executive.test.cost').includes('ops0:')))
 await home.evaluate(()=>financeSync.publish(true))
 assert.deepEqual(versions[2],versions[0])
 console.log('PASS sync')
 }finally{await browser.close()}
})()
