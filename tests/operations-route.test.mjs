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
 let handler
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
  return Response.json({message:{period:'day',date,from_date:date,to_date:date,current:[{dept:'A',etype:'CT',shift:'Day',work:3,total:4}],daily:[{key:date,work:3,total:4}]}})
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
 assert.deepEqual(calls.pop(),['get_unplan_loss',{period:'closing',date,from_date:start,to_date:date,line:'[]',model:'[]',refresh:'1'},'POST'])
 pending.currency='USD'
 assert.equal((await (await read('pending')).json()).pending.currencyConfirmed,true)
 pending.currency='VND'
 assert.equal((await read('pending')).status,502)
 const {manpower}=await (await read('manpower')).json()
 assert.deepEqual(calls.find(r=>r[0]==='get_attendance_report'),['get_attendance_report',{period:'day',date,to_date:'',department:'',shift:'',employment_type:''},'POST'])
 assert.equal(manpower.attendance,75)
 assert.equal(manpower.target,null)
 assert.equal(manpower.source,'attendance_report')
})
