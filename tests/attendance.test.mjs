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
