import test from 'node:test'
import assert from 'node:assert/strict'

test('Line Confirm requests the selected day and rejects mismatched or missing data',async t=>{
 const date='2026-12-18',origin='https://dashboard.test',email='viewer@example.test'
 const env={DASHBOARD_ORIGIN:origin,APPROVED_EMAILS:email,SUPABASE_URL:'https://auth.test',ERP_KEY:'mock',ERP_SECRET:'mock'}
 let handler, unavailableShift='', report={from_date:date,to_date:date,totals:{line_confirm_qty:19111}}
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;delete globalThis.Deno})
 globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn}}
 globalThis.fetch=async (url,options)=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user')return Response.json({email,email_confirmed_at:date,app_metadata:{provider:'google'},identities:[{provider:'google',identity_data:{email_verified:true,email}}]})
  assert.ok(url.endsWith('.production_dashboard.get_dashboard'))
  if(options.body.get('shift')===unavailableShift)return new Response('',{status:503})
  assert.equal(options.method,'POST')
  assert.deepEqual(Object.fromEntries(options.body),{from_date:date,to_date:date,shift:options.body.get('shift'),team:'All',lines:'[]',models:'[]',line_leader:'[]',shift_leader:'[]',scope:'overview'})
  assert.ok(['Day','Night'].includes(options.body.get('shift')))
  const message=structuredClone(report)
  if(message.totals.line_confirm_qty!=null)message.totals.line_confirm_qty=options.body.get('shift')==='Day'?20000:15495
  return Response.json({message})
 }
 await import(process.env.PRODUCTION_TEST_ENTRY||'../supabase/functions/production/index.ts?line-confirm')
 const read=()=>handler(new Request(origin+'/?date='+date+'&report=line-confirm',{headers:{origin,authorization:'Bearer mock'}}))
 assert.deepEqual(await (await read()).json(),{date,lineConfirm:35495,lineConfirmByShift:{A:20000,C:15495}})
 unavailableShift='Night'
 assert.equal((await read()).status,502)
 unavailableShift=''
 report={...report,from_date:'2026-12-01'}
 assert.equal((await read()).status,502)
 report={from_date:date,to_date:date,totals:{}}
 assert.equal((await read()).status,502)
})
