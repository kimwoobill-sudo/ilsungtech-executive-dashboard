import test from 'node:test'
import assert from 'node:assert/strict'
import {check} from '../scripts/check-nexterp.mjs'
const date='2026-01-15',secret='private-value'
const env=k=>({ERP_KEY:secret,ERP_SECRET:secret,ERP_OQC_METHOD:'ilsungtech_erp.api.fixture'})[k]

test('invalid configuration and date cannot trigger network calls',async()=>{
 const request=()=>assert.fail('unexpected ERP request')
 assert.equal((await check('2026-02-30',env,request)).status,'invalid_date')
 assert.equal((await check(date,()=>'',request)).status,'missing_server_credentials')
})

test('diagnostics isolate endpoints and omit sensitive values, preserving zero',async()=>{
 const calls=[]
 const result=await check(date,env,async(url,options)=>{
  calls.push([new URL(url).origin,options.method,options.redirect])
  if(url.includes('fixture'))return Response.json({message:{date,rows:[{line:secret,inspected:10,defective:0}],dashboard:{goal:0,mtdRate:0}}})
  if(url.includes('unplan_loss'))return new Response(secret,{status:403})
  if(url.includes('standard_manpower'))throw Error(secret)
  return Response.json({message:{snapshot_date:date,rows:[{department:secret,employment_type:'CT',shift:'D',work_qty:0,off_qty:1}]}})
 })
 assert.equal(calls.length,4)
 for(const call of calls)assert.deepEqual(call,['https://next.il-sungtech.com','GET','error'])
 assert.equal(result.status,'incomplete')
 assert.equal(result.reports.pending.status,'http_403')
 assert.ok(result.reports.manpower.missing.includes('target'))
 assert.ok(!result.reports.manpower.missing.includes('attendance'))
 for(const field of ['goal','rate','mtdRate'])assert.ok(!result.reports.quality.missing.includes(field))
 assert.ok(!JSON.stringify(result).includes(secret))
})

test('unknown currency, unknown unit and missing plan are flagged independently',async()=>{
 const amount={amount:0}
 const code={code:secret,name:secret,kind:'M',models:'A',opening:0,issued:0,saving:0,adjust:0,remaining:0,remaining_qty:3000}
 const result=await check(date,k=>k==='ERP_OQC_METHOD'?undefined:env(k),async url=>{
  if(!url.includes('unplan_loss'))throw Error(secret)
  return Response.json({message:{from_date:'2026-01-01',to_date:date,counted_from:date,generated_at:date,opening:amount,issued:amount,saving:amount,offset:amount,adjust:amount,current:amount,codes:[code,{...code,unit:'EA'}]}})
 })
 assert.equal(result.reports.quality.status,'method_not_configured')
 for(const field of ['currency','codes.unit','codes.plans','codes.idle_days'])assert.ok(result.reports.pending.missing.includes(field))
 assert.ok(!JSON.stringify(result).includes(secret))
})
