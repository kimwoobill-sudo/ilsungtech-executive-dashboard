import {activeAttendance} from '../supabase/functions/production/attendance.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {attendancePayload} from '../supabase/functions/production/attendance.mjs'
const date='2026-12-18'
const report=()=>({period:'day',date,from_date:date,to_date:date,current:[{dept:'A',etype:'CT',shift:'HC',work:2,total:2},{dept:'B',etype:'CT',shift:'D',work:1,total:3}],daily:[{key:date,total:5,work:3}]})
test('attendance uses HR totals and has no invented standard',()=>{
 const result=attendancePayload(report(),date)
 assert.deepEqual([result.working,result.off,result.active,result.target],[3,2,5,null])
 assert.equal(result.attendance,60)
})
test('attendance rejects mismatched dates, totals and impossible counts',()=>{
 const r=report();r.daily[0].total=6
 assert.throws(()=>attendancePayload(r,date))
 const q=report();q.current[0].work=3
 assert.throws(()=>attendancePayload(q,date))
 assert.throws(()=>attendancePayload(report(),'2026-12-17'))
})

test('standards require complete matching departments and shifts',()=>{
 const standard={from_date:date,to_date:date,current:[{dept:'A',shift:'hc',standard:2},{dept:'B',shift:'d',standard:3.5}]}
 assert.equal(attendancePayload(report(),date,standard).target,5.5)
 for(const invalid of [{...standard,to_date:'2026-12-17'},{...standard,current:standard.current.slice(0,1)},{...standard,current:[...standard.current,standard.current[0]]},{...standard,current:[standard.current[0],{...standard.current[1],standard:-1}]}])assert.equal(attendancePayload(report(),date,invalid).target,null)
})

test('normalizes observed shift labels and rejects duplicates after normalization',()=>{
 const m=report()
 m.current[1].shift='Ca ngày'
 const standard={from_date:date,to_date:date,current:[{dept:'A',shift:'hc',standard:2},{dept:'B',shift:'day',standard:3}]}
 assert.equal(attendancePayload(m,date,standard).target,5)
 standard.current.push({dept:'B',shift:'Ca ngày',standard:3})
 assert.equal(attendancePayload(m,date,standard).target,null)
})

test('active shift compares consistent attendance and standards across Vietnam shift boundaries',async()=>{
 const {activeAttendance}=await import('../supabase/functions/production/attendance.mjs')
 const m={period:'day',date,from_date:date,to_date:date,current:[{dept:'A',etype:'CT',shift:'Ca ngày',work:20,total:22},{dept:'A',etype:'CT',shift:'Ca đêm',work:15,total:16},{dept:'B',etype:'CT',shift:'HC',work:3,total:4}],daily:[{key:date,work:38,total:42}]}
 const standard={from_date:date,to_date:date,current:[{dept:'A',shift:'day',standard:24},{dept:'A',shift:'night',standard:18},{dept:'B',shift:'hc',standard:5}]}
 for(const [when,scope,working,target] of [['2026-12-18T01:00:00Z','day',23,29],['2026-12-18T13:00:00Z','night',15,18],['2026-12-18T17:00:00Z','night',15,18]]){
  const result=activeAttendance(m,date,standard,new Date(when))
  assert.deepEqual(result.structure,[{type:'CT',active:42}])
  assert.deepEqual([result.scope,result.working,result.target],[scope,working,target])
 }
 assert.equal(activeAttendance(m,date,standard,new Date('2026-12-20T13:00:00Z')).scope,'day')
})

test('past day includes uploaded night shift in total',()=>{
 const message={period:'day',date:'2026-12-20',from_date:'2026-12-20',to_date:'2026-12-20',
 current:[{dept:'PROD',etype:'CT',shift:'Day',work:8,total:10},{dept:'PROD',etype:'CT',shift:'Night',work:9,total:10}],
 daily:[{key:'2026-12-20',work:17,total:20}]}
 const r=activeAttendance(message,'2026-12-20',null,new Date('2026-12-21T05:00:00Z'))
 assert.equal(r.working,17)
 assert.equal(r.active,20)
 assert.equal(r.scopeLabel,'Total · Tất cả ca')
})
