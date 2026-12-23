import test from 'node:test'
import assert from 'node:assert/strict'
import {cumulative, previousPeriod, priorOutput, byST, validTarget, groupOutput} from '../src/production.mjs'

test('production day crosses midnight and ends at 07h', () => {
  const totals = cumulative([{label:'00h',output:2},{label:'07h',output:5},{label:'08h',output:10},{label:'23h',output:8}])
  assert.deepEqual([...totals], [['08h',10],['23h',18],['00h',20],['07h',25]])
})

test('month end is clamped without overflowing into the current month', () => {
  assert.equal(previousPeriod('2025-01-01'),'2024-12-01')
  assert.equal(previousPeriod('2024-03-31'),'2024-02-29')
  assert.equal(previousPeriod('2025-03-29'),'2025-02-28')
  assert.equal(previousPeriod('2025-12-16'),'2025-11-16')
})

test('subtract only later hours of the last day of the comparison month', () => {
  const date='2025-02-16'
  const month={date,start:'2025-02-01',kpi:{output:500}}
  const end={date,kpi:{output:80},hours:[{label:'08h',output:20},{label:'11h',output:10},{label:'00h',output:50}]}
  assert.equal(priorOutput(month,end,'11h'),450)
  assert.equal(priorOutput(month,end,'00h'),500)
  assert.equal(priorOutput(month,null,null),500)
  assert.equal(priorOutput(month,null,'11h'),null)
  assert.equal(priorOutput(month,{...end,hours:[]},'11h'),null)
  assert.equal(priorOutput({...month,start:date},end,'11h'),null)
})

test('group by ERP parent, retain production quantities and unknown models', () => {
  const rows=[{model:'X1',output:5},{model:'X1 AUTO',output:7},{model:'X1 Block 3',output:3},{model:'A2',output:8},{model:'A3',output:6}]
  const labels=[{model:'x1',group:'Smart',output:400},{model:'A2',group:'Tablet'}]
  assert.deepEqual(groupOutput(rows,labels),{totals:{Smart:12,Block:3,Tab:8,'Khác':6},unknown:['A3']})
})

test('ST descending with missing values last and target validation', () => {
  assert.deepEqual([0,46.4,null,72,55].map(v=>({v})).sort(byST).map(x=>x.v),[72,55,46.4,0,null])
  assert.deepEqual([0,NaN,65,70.5,100,101].map(validTarget),[false,false,true,true,true,false])
})

test('explicit Block 3 takes precedence over generic Smart mapping without counting twice',()=>{
 const rows=['S958 Block 3','S958','S958_BLOCK-3','S958 Block 30','Q'].map((model,i)=>({model,output:[5340,1464,10,5,20][i]}))
 const groups=rows.map(({model})=>({model,group:model==='Q'?'Block 3':'Smart'}))
 assert.deepEqual(groupOutput(rows,groups).totals,{Block:5370,Smart:1469,Tab:0,'Khác':0})
})

test('daily plan preserves zero, overproduction and missing targets',async()=>{
 const {productionProgress}=await import('../src/production.mjs')
 assert.deepEqual(productionProgress({output:0,target:100}),{percent:0,gap:100})
 assert.deepEqual(productionProgress({output:115,target:100}),{percent:115,gap:-15})
 for(const target of [null,0,-1,undefined,Infinity])assert.equal(productionProgress({output:10,target}),null)
 assert.equal(productionProgress(null),null)
})

import {workingMinutes,hourlyGoals} from '../src/production.mjs'
test('Line Confirm accounts for breaks, missing readings, midnight and shift rounding',()=>{
 const minutes=workingMinutes([[0,30],[120,720],[720,960],[990,1440]])
 assert.deepEqual(hourlyGoals(1320,['08h','09h','10h','19h','23h','00h','07h'],'All',minutes),[30,30,90,630,870,900,1320])
 assert.deepEqual(hourlyGoals(1320,['20h','00h','07h'],'C',minutes),[60,270,690])
 assert.equal(hourlyGoals(38491,['19h'],'A',minutes)[0]+hourlyGoals(38491,['07h'],'C',minutes)[0],38491)
 assert.deepEqual(hourlyGoals(10,['08h'],'A',Array(24).fill(0)),[])
})
import {shiftMinutes} from '../src/production.mjs'
test('shift periods exclude meals, support days off and validate boundaries',()=>{
 const m=shiftMinutes('08:00-12:00, 12:45-20:00','20:00-00:00, 01:00-08:00')
 assert.equal(m[4],15)
 assert.equal(m[16],0)
 assert.equal(m[23],60)
 assert.equal(shiftMinutes('08:00-17:00','0')[12],0)
 assert.throws(()=>shiftMinutes('08:00-20:30','0'))
 assert.throws(()=>shiftMinutes('08:00-17:00, 16:00-18:00','0'))
})

import {scheduledMinutes} from '../src/production.mjs'
test('confirmed schedule has 610 working minutes per shift and a flat meal hour',()=>{
 const shift=[60,60,50,60,0,60,60,50,60,60,30,60]
 assert.deepEqual(scheduledMinutes,[...shift,...shift])
 assert.deepEqual(hourlyGoals(1220,['11h','12h','19h','23h','00h','07h'],'All',scheduledMinutes),[230,230,610,840,840,1220])
 assert.deepEqual(hourlyGoals(38491,['19h'],'A',scheduledMinutes),[19246])
 assert.deepEqual(hourlyGoals(38491,['07h'],'C',scheduledMinutes),[19245])
})

test('separate Line Confirm plans use full shift minutes and join at shift boundary',()=>{
 const plans={A:20000,C:15495}
 assert.deepEqual(hourlyGoals(plans,['08h','11h','12h','18h','19h','20h','07h'],'All',scheduledMinutes),[1967,7541,7541,18033,20000,21524,35495])
 assert.deepEqual(hourlyGoals(plans,['18h','19h'],'A',scheduledMinutes),[18033,20000])
 assert.deepEqual(hourlyGoals(plans,['20h','23h','00h','07h'],'C',scheduledMinutes),[1524,5842,5842,15495])
 assert.equal(hourlyGoals(plans,['19h'],'A',scheduledMinutes)[0]+hourlyGoals(plans,['07h'],'C',scheduledMinutes)[0],35495)
 assert.deepEqual(hourlyGoals({A:20000,C:0},['19h','07h'],'All',scheduledMinutes),[20000,20000])
 assert.deepEqual(hourlyGoals({A:0,C:15495},['19h','07h'],'All',scheduledMinutes),[0,15495])
 assert.deepEqual(hourlyGoals({A:20000},['18h'],'All',scheduledMinutes),[])
 assert.deepEqual(hourlyGoals({A:20000,C:-1},['18h'],'All',scheduledMinutes),[])
})

import {hourEnd} from '../src/production.mjs'
test('cumulative points show closing hour without moving ERP slots',()=>{
 const totals=cumulative([{label:'08h',output:1330},{label:'09h',output:2030}])
 assert.deepEqual([...totals].map(([h,v])=>[hourEnd(h),v]),[['09h',1330],['10h',3360]])
 assert.deepEqual(['19h','20h','23:00','00h','07h'].map(hourEnd),['20h','21h','00h','01h','08h'])
 assert.equal(totals.get('09h'),3360)
})
