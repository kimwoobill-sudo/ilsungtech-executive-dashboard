import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unplanned,planWindow} from '../src/operations-panels.mjs'
import {qualityPayload,manpowerPayload} from '../supabase/functions/production/operations.mjs'
const op=new Function(readFileSync('src/operations.js','utf8')+';return operations')()
const date='2026-01-31'
test('only requested supported reports supply overview, failures stay isolated',async()=>{
 const calls=[]
 const reports=await op.summary(async(day,force,{report})=>{
  calls.push(report)
  if(report==='pending')throw Error()
  return {date,quality:{date,rate:0,mtdRate:1}}
 },['quality','pending'],date)
 assert.deepEqual(calls,['quality','pending'])
 assert.deepEqual(op.metrics(reports,date,date),[0,undefined,undefined,undefined,undefined])
 assert.equal(op.metrics(reports,'2026-01-01',date)[0],1)
})
test('overview never uses USD as EA or an incorrect date',async()=>{
 const result=await op.summary(async()=>({date,manpower:{date:'2025-01-01',working:80}}),['manpower'],date)
 assert.equal(result.manpower,null)
 assert.equal(op.metrics({pending:{totals:{current:123}}},date,date)[4],undefined)
})
test('plan windows clamp to month and distinguish missing schedule from empty',()=>{
 assert.deepEqual(planWindow(date,false),[date,'2026-02-28'])
 assert.deepEqual(planWindow('2024-03-31',true),['2024-02-29','2024-03-31'])
 const code={unit:'EA',qty:2100,plans:[]}
 assert.deepEqual(unplanned([code,{...code,unit:null},{...code,plans:null},{...code,plans:['2026-02-28']}],date,false),[code])
})
test('OQC reports use ERP targets, reject cross-month data and preserve zero',()=>{
 const data={date,rows:[],dashboard:{goal:0,mtdRate:0,daily:[{date,rate:0}]}}
 assert.equal(qualityPayload(data,date).goal,0)
 data.dashboard.daily[0].date='2025-12-31'
 assert.throws(()=>qualityPayload(data,date))
})
test('staffing extensions keep only aggregate fields',()=>{
 const data={snapshot_date:date,rows:[],dashboard:{tenure:[{type:'A',buckets:[1,0,0,0,0],name:'hidden'}]}}
 assert.deepEqual(manpowerPayload(data,date).tenure,[{type:'A',buckets:[1,0,0,0,0]}])
 data.dashboard.tenure[0].buckets=[1]
 assert.throws(()=>manpowerPayload(data,date))
})
