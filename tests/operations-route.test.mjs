import test from 'node:test'
import assert from 'node:assert/strict'

test('quality route requires authorization and a server-configured method',async t=>{
 const date='2026-01-15',origin='https://dashboard.test',email='viewer@example.test'
 const env={DASHBOARD_ORIGIN:origin,APPROVED_EMAILS:email,SUPABASE_URL:'https://auth.test',ERP_KEY:'mock',ERP_SECRET:'mock'}
 let handler,erpCalls=0
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;delete globalThis.Deno})
 globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn}}
 globalThis.fetch=async url=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user')return Response.json({email,email_confirmed_at:date,app_metadata:{provider:'google'},identities:[{provider:'google',identity_data:{email_verified:true,email}}]})
  erpCalls++
  assert.equal(new URL(url).pathname,'/api/method/ilsungtech_erp.api.fixture')
  assert.equal(new URL(url).search,'?date='+date)
  return Response.json({message:{date,rows:[{line:'A',inspected:50,defective:1,private:'hidden'}]}})
 }
 await import('../supabase/functions/production/index.ts')
 const request=(authorization='Bearer mock')=>handler(new Request(origin+'/?date='+date+'&report=quality&method=ignored',{headers:{origin,authorization}}))
 assert.equal((await request('')).status,401)
 assert.equal((await request()).status,501)
 env.ERP_OQC_METHOD='ilsungtech_erp.api.fixture?override=true'
 assert.equal((await request()).status,501)
 assert.equal(erpCalls,0)
 env.ERP_OQC_METHOD='ilsungtech_erp.api.fixture'
 const response=await request()
 assert.equal(response.status,200)
 const {quality}=await response.json()
 assert.equal(quality.rate,2)
 assert.equal(quality.rows[0].private,undefined)
 assert.equal(erpCalls,1)
})
