import test from 'node:test'
import assert from 'node:assert/strict'

test('pending errors identify period, date, balance, timeout and HTTP without returning private data',async t=>{
 const date='2026-12-21',origin='https://dashboard.test',email='viewer@example.test',privateValue='DO_NOT_RETURN_PRIVATE_REPORT'
 const env={DASHBOARD_ORIGIN:origin,APPROVED_EMAILS:email,SUPABASE_URL:'https://auth.test',ERP_KEY:privateValue,ERP_SECRET:privateValue}
 let handler,mode='start',erpCalls=0
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;delete globalThis.Deno})
 globalThis.Deno={env:{get:k=>env[k]},serve:fn=>{handler=fn}}
 globalThis.fetch=async url=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user')return Response.json({email,email_confirmed_at:date,app_metadata:{provider:'google'},identities:[{provider:'google',identity_data:{email_verified:true,email}}]})
  erpCalls++
  if(mode==='http')return new Response(privateValue,{status:503})
  if(mode==='timeout')throw Object.assign(Error(privateValue),{name:'TimeoutError'})
  return Response.json({message:{period:mode==='period'?'day':'closing',from_date:mode==='start'?date:'2026-12-01',to_date:mode==='end'?'2026-12-20':date,
   counted_from:'2026-12-01',generated_at:date,opening:{amount:100},issued:{amount:20},saving:{amount:5},current:{amount:mode==='balance'?999:115},codes:mode==='codes'?{}:[],privateValue}})
 }
 await import(process.env.PRODUCTION_TEST_ENTRY||'../supabase/functions/production/index.ts?pending-errors')
 const request=authorization=>handler(new Request(origin+'/?date='+date+'&report=pending',{headers:{origin,authorization}}))
 assert.equal((await request('')).status,401)
 assert.equal(erpCalls,0)
 for(const [value,code] of [['start','PENDING_START_DATE'],['period','PENDING_PERIOD'],['end','PENDING_END_DATE'],['codes','PENDING_CODES'],['balance','PENDING_BALANCE'],['timeout','PENDING_TIMEOUT'],['http','PENDING_HTTP_503']]){
  mode=value
  const r=await request('Bearer fixture'),body=await r.json()
  assert.equal(r.status,502)
  assert.equal(body.code,code)
  assert.ok(!JSON.stringify(body).includes(privateValue))
  if(value==='start')assert.deepEqual(body.pendingPeriod,{from:date,to:date,period:'closing'})
 }
 mode='valid'
 const response=await request('Bearer fixture')
 assert.equal(response.status,200)
 assert.equal((await response.json()).pending.totals.current,115)
})
