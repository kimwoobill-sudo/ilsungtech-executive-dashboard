import test from 'node:test'
import assert from 'node:assert/strict'
import {operationsReader} from '../supabase/functions/production/reader.mjs'

test('pending requests explicit month-to-selected-date bounds rather than relying on closing defaults',async()=>{
 const env=k=>({ERP_KEY:'fixture',ERP_SECRET:'fixture'})[k]
 for(const date of ['2026-12-21','2026-12-01','2026-11-19','2027-01-01']){
  const start=date.slice(0,8)+'01'
  const reader=operationsReader(env,async(url,options)=>{
   const p=Object.fromEntries(options.body)
   assert.equal(p.period,'custom')
   assert.equal(p.date,start)
   assert.equal(p.from_date,undefined)
   assert.equal(p.to_date,date)
   return Response.json({message:{period:p.period,from_date:p.date,to_date:p.to_date||'2026-12-22',opening:{amount:100},issued:{amount:20},saving:{amount:5},current:{amount:115},counted_from:start,generated_at:'2026-12-22',codes:[]}})
  })
  const result=await reader.read('pending',date)
  assert.equal(result.date,date)
  assert.equal(result.start,start)
  assert.equal(result.totals.current,115)
 }
})
test('ERP ignoring the requested cutoff still fails with its actual date window',async()=>{
 const reader=operationsReader(k=>({ERP_KEY:'fixture',ERP_SECRET:'fixture'})[k],async()=>Response.json({message:{from_date:'2026-12-01',to_date:'2026-12-22',codes:[]}}))
 await assert.rejects(reader.read('pending','2026-12-21'),error=>error.message==='Invalid ERP pending end'&&error.pendingPeriod.to==='2026-12-22')
})
