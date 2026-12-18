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
