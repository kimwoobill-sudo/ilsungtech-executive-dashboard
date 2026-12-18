import test from 'node:test'
import assert from 'node:assert/strict'

test('Line Confirm requests the selected day and rejects mismatched or missing data',async t=>{
 const date='2026-12-18',origin='https://dashboard.test',email='viewer@example.test'
 const env={DASHBOARD_ORIGIN:origin,APPROVED_EMAILS:email,SUPABASE_URL:'https://auth.test',ERP_KEY:'mock',ERP_SECRET:'mock'}
 let handler, report={from_date:date,to_date:date,totals:{line_confirm_qty:19111}}
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;delete globalThis.Deno})
 globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn}}
 globalThis.fetch=async (url,options)=>{
  if(url===env.SUPABASE_URL+'/auth/v1/user')return Response.json({email,email_confirmed_at:date,app_metadata:{provider:'google'},identities:[{provider:'google',identity_data:{email_verified:true,email}}]})
  assert.ok(url.endsWith('.production_dashboard.get_dashboard'))
  assert.equal(options.method,'POST')
  assert.deepEqual(Object.fromEntries(options.body),{from_date:date,to_date:date,shift:'All',team:'All',lines:'[]',models:'[]',line_leader:'[]',shift_leader:'[]',scope:'overview'})
  return Response.json({message:report})
 }
 await import('../supabase/functions/production/index.ts?line-confirm')
 const read=()=>handler(new Request(origin+'/?date='+date+'&report=line-confirm',{headers:{origin,authorization:'Bearer mock'}}))
 assert.deepEqual(await (await read()).json(),{date,lineConfirm:19111})
 report={...report,from_date:'2026-12-01'}
 assert.equal((await read()).status,502)
 report={from_date:date,to_date:date,totals:{}}
 assert.equal((await read()).status,502)
})
