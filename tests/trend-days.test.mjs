import test from 'node:test'
import assert from 'node:assert/strict'
import {trendDays,movementWindow} from '../src/trend-days.mjs'
test('daily charts roll across years and end on the selected date',()=>{
 for(const [day,start,length] of [['2027-01-02','2026-12-03',31],['2027-01-03','2026-12-04',31],['2027-01-31','2027-01-01',31],['2028-02-01','2028-01-04',29],['2027-03-01','2027-02-01',29]]){
  const days=trendDays(day)
  assert.deepEqual([days[0],days.at(-1),new Set(days).size],[start,day,length])
 }
})
test('movement counts overlapping reports once and distinguishes missing and zero',()=>{
 const days=trendDays('2027-01-02').slice(-4)
 const events=movementWindow(days,[{start:days[1],end:days[1],events:[{date:days[1],joined:4,left:2}]},{start:days[1],end:days[3],events:[{date:days[1],joined:3,left:1}]}])
 assert.deepEqual(events.map(e=>e.joined),[null,3,0,0])
})
