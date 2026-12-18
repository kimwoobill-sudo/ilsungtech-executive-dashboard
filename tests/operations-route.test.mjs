import test from 'node:test'
import assert from 'node:assert/strict'

test('quality route requires authorization and a server-configured method',async t=>{
 const date='2026-01-15',origin='https://dashboard.test',email='viewer@example.test'
 const env={DASHBOARD_ORIGIN:origin,APPROVED_EMAILS:email,SUPABASE_URL:'https://auth.test',ERP_KEY:'mock',ERP_SECRET:'mock'}
 let handler,erpCalls=0
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;delete globalThis.Deno})
 globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn}}
 globalThis.fetch=async (url,options)=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user')return Response.json({email,email_confirmed_at:date,app_metadata:{provider:'google'},identities:[{provider:'google',identity_data:{email_verified:true,email}}]})
  if(new URL(url).pathname.endsWith('production_progress.get_report'))return Response.json({message:{plan_date:date,kpi:{output:0},hourly:[],line_models:[]}})
  erpCalls++
  assert.equal(new URL(url).pathname,'/api/method/ilsungtech_erp.api.fixture')
  assert.equal(new URL(url).search,'?date='+date)
  return Response.json({message:{date,rows:[{line:'A',inspected:50,defective:1,private:'hidden'}]}})
 }
 await import('../supabase/functions/production/index.ts')
 const request=(authorization='Bearer mock')=>handler(new Request(origin+'/?date='+date+'&report=quality&method=ignored',{headers:{origin,authorization}}))
 const capabilities=async()=>{
  const result=await handler(new Request(origin+'/?date='+date,{headers:{origin,authorization:'Bearer mock'}}))
  return (await result.json()).operationsReports
 }
 assert.deepEqual(await capabilities(),['pending','manpower'])
 assert.equal((await request('')).status,401)
 assert.equal((await request()).status,501)
 env.ERP_OQC_METHOD='ilsungtech_erp.api.fixture?override=true'
 assert.equal((await request()).status,501)
 assert.equal(erpCalls,0)
 env.ERP_OQC_METHOD='ilsungtech_erp.api.fixture'
 assert.deepEqual(await capabilities(),['quality','pending','manpower'])
 const response=await request()
 assert.equal(response.status,200)
 const {quality}=await response.json()
 assert.equal(quality.rate,2)
 assert.equal(quality.rows[0].private,undefined)
 assert.equal(erpCalls,1)
})

test('pending and manpower enforce access and use the correct ERP periods',async t=>{
 const date='2026-03-02',start='2026-03-01',origin='https://dashboard.test',email='viewer@example.test'
 const env={DASHBOARD_ORIGIN:origin,APPROVED_EMAILS:email,SUPABASE_URL:'https://auth.test',ERP_KEY:'mock',ERP_SECRET:'mock'}
 let handler,standardAvailable=false
 const calls=[],original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;delete globalThis.Deno})
 globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn}}
 const amount={amount:0}
 const pending={from_date:start,to_date:date,opening:amount,issued:amount,saving:amount,offset:amount,adjust:amount,current:amount,counted_from:start,generated_at:date,codes:[]}
 globalThis.fetch=async (url,options)=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user')return Response.json({email,email_confirmed_at:date,app_metadata:{provider:'google'},identities:[{provider:'google',identity_data:{email_verified:true,email}}]})
  const {pathname,searchParams}=new URL(url)
  calls.push([pathname.split('.').at(-1),Object.fromEntries(options?.body || searchParams),options?.method])
  if(pathname.endsWith('.get_unplan_loss'))return Response.json({message:pending})
  if(pathname.endsWith('.get_manpower_entry_matrix'))return Response.json({message:{snapshot_date:date,rows:[{department:'A',employment_type:'CT',shift:'Day',work_qty:3,off_qty:1}]}})
  if(!standardAvailable)return new Response('upstream detail',{status:503})
  return Response.json({message:{plan_date:date,totals:{missing_line_shifts:0,standard_mp_total:5}}})
 }
 await import('../supabase/functions/production/index.ts?operations')
 const read=(report,day=date,source=origin)=>handler(new Request(origin+'/?date='+day+'&report='+report,{headers:{origin:source,authorization:'Bearer mock'}}))
 for(const report of ['pending','manpower']){
  assert.equal((await read(report,date,'https://other.test')).status,403)
  assert.equal((await read(report,'2026-02-29')).status,400)
  env.APPROVED_EMAILS=''
  assert.equal((await read(report)).status,403)
  env.APPROVED_EMAILS=email
 }
 assert.deepEqual(calls,[])
 const loss=await (await read('pending')).json()
 assert.equal(loss.pending.currencyConfirmed,false)
 assert.deepEqual(calls.pop(),['get_unplan_loss',{period:'closing',date,line:'[]',model:'[]',refresh:'0'},'POST'])
 pending.currency='USD'
 assert.equal((await (await read('pending')).json()).pending.currencyConfirmed,true)
 pending.currency='VND'
 assert.equal((await read('pending')).status,502)
 const {manpower}=await (await read('manpower')).json()
 assert.deepEqual(calls.slice(-2),[['get_manpower_entry_matrix',{snapshot_date:date},'GET'],['get_standard_manpower_view',{plan_date:date},'GET']])
 assert.equal(manpower.attendance,75)
 assert.equal(manpower.target,null)
 assert.match(manpower.warning,/Không tải được/)
 assert.doesNotMatch(manpower.warning,/upstream detail/)
 standardAvailable=true
 assert.equal((await (await read('manpower')).json()).manpower.target,5)
})
