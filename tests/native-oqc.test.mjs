import test from 'node:test'
import assert from 'node:assert/strict'
import {nativeQuality} from '../supabase/functions/production/oqc.mjs'
const date='2026-02-02'
const row={date,team:'A',line:'L1',model:'Alpha',ng:10,output:200,scrap:2,target:4,match_status:'matched',defects:[['private']]}
const response={period:'day',from_date:date,to_date:date,targets_available:true,rows:[row],
 previous_from:'2026-02-01',previous_to:'2026-02-01',previous:{out:1000,ng:60,mng:55,scrap:3,by_line:{L1:{ng:10,out:250}}},
 hourly:[{key:'08-09',ng:5,out:100}],trend:[{key:'2026-02-01',out:1000,ng:60,mng:55,scrap:3,has:true}]}

test('native OQC groups by line across teams and models with weighted rates and targets',()=>{
 const q=nativeQuality({...response,rows:[row,{...row,model:'Beta',team:'C',output:800,ng:20,target:6}]},date)
 assert.equal(q.rate,3)
 assert.equal(q.rows.length,1)
 assert.equal(q.teams.length,2)
 assert.equal(q.models.length,2)
 assert.equal(q.rows[0].goal,5.6)
 assert.equal(q.rows[0].previous,4)
 assert.equal(q.previousRate,6)
 assert.equal(q.previous.matchedNg,55)
 assert.equal(q.mtdRate,4.5)
 assert.equal(q.hours[0].rate,5)
 assert.equal(q.scrap,.4)
 assert.equal(q.daily[0].scrap,.3)
 assert.doesNotMatch(JSON.stringify(q),/private/)
})
test('occurrences may exceed output and unmatched NG stays separate',()=>{
 const q=nativeQuality({...response,rows:[{...row,ng:220},{...row,output:null,match_status:'unmatched',ng:2}]},date)
 assert.equal(q.rate,111)
 assert.equal(q.matchedNg,220)
 assert.equal(q.ng,222)
 assert.equal(nativeQuality({...response,rows:[{...row,output:0}]},date).rate,null)
})
test('missing target, incomplete window and stale comparison are not replaced with fixed values',()=>{
 const q=nativeQuality({...response,rows:[{...row,target_error:true}],trend:[],previous_from:'2026-01-01'},date)
 assert.equal(q.goal,null)
 assert.equal(q.mtdRate,null)
 assert.equal(q.previousRate,null)
})
test('reject mismatched dates and invalid counters',()=>{
 for(const invalid of [{date:'2026-02-01'},{output:null},{ng:-1},{scrap:1.5}])
  assert.throws(()=>nativeQuality({...response,rows:[{...row,...invalid}]},date))
 assert.throws(()=>nativeQuality({...response,trend:response.trend.concat(response.trend)},date))
})
test('group breakdown and server target must agree with selected day totals',()=>{
 const current={key:date,ng:10,mng:10,out:200,target:3.75,by_group:{A:4,B:6}}
 const read=r=>nativeQuality({...response,trend:[r]},date)
 assert.equal(read(current).goal,3.75)
 assert.equal(read(current).defectGroups.length,2)
 assert.deepEqual(read({...current,ng:11}).defectGroups,[])
})

test('month report excludes future rows and checks the selected day matches',async()=>{
 const {nativeQualityMonth}=await import('../supabase/functions/production/oqc.mjs')
 const month={period:'month',from_date:'2026-02-01',to_date:'2026-02-28',rows:[{date:'2026-02-01',ng:60,output:1000},{date,ng:10,output:200},{date:'2026-02-03',ng:900,output:1000}]}
 assert.equal(nativeQualityMonth(month,date,{ng:10,output:200}),70/1200*100)
 assert.throws(()=>nativeQualityMonth(month,date,{ng:11,output:200}))
 assert.throws(()=>nativeQualityMonth({...month,from_date:'2026-01-01'},date,{ng:10,output:200}))
 assert.equal(nativeQualityMonth({...month,rows:[]},date,{ng:0,output:0}),null)
})

test('month failure returns a safe diagnostic while preserving daily report',async()=>{
 const {operationsReader,oqcDashboard}=await import('../supabase/functions/production/reader.mjs')
 const env=k=>({ERP_OQC_METHOD:oqcDashboard,ERP_KEY:'k',ERP_SECRET:'s'})[k]
 const reader=operationsReader(env,async(_url,init)=>{
  const month=init.body.get('period')==='month'
  return Response.json({message:month?{period:'month',from_date:'2026-02-01',to_date:'2026-02-28',rows:[]} :response})
 })
 const q=await reader.read('quality',date)
 assert.equal(q.rate,5)
 assert.equal(q.mtdRate,null)
 assert.equal(q.mtdStatus,'snapshots_differ')
})
