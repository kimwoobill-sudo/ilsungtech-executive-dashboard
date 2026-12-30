import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const d='2026-12-28'
const report={kpi:{output:12000,eff_st:72.55},rows:[{model:'A',output:9000},{model:'B',output:3000}]}
const sales={amount:120000000,qty:12000,missing:2000}
const {analysisDay,analysisGroups}=new Function('data','working','lookup','sum','wk',
 src.slice(src.indexOf('function analysisDay('),src.indexOf('let analysisCharts'))+';return {analysisDay,analysisGroups}')(
 {'2026-W53':[142048000,92,11],['hours'+d]:[500,88]},x=>x===d,m=>({A:5,B:6})[m],xs=>xs.reduce((a,b)=>a+b,0),()=>'2026-W53')
test('Auto hours count once per working day and ST is converted to hours',()=>{
 const r=analysisDay(d,report,sales)
 assert.equal(r.auto,1012)
 assert.equal(r.total,1600)
 assert.equal(r.std,1050)
 assert.equal(r.avgST,5.25)
 assert.equal(r.mh,65.625)
 assert.equal(r.price,12000)
 assert.equal(analysisDay('2027-01-01',report,sales).auto,0)
})
test('Missing ST names the model and leaves sales intact',()=>{
 const r=analysisDay(d,{...report,rows:[{model:'TEST',output:12000}]},sales)
 assert.equal(r.mh,null)
 assert.match(r.notes.join(),/TEST/)
 assert.equal(r.amount,sales.amount)
 assert.equal(analysisDay(d,report,{...sales,missing:12000}).price,null)
})
test('MH aggregates by hours and month boundaries split a shared ISO week',()=>{
 const rows=[analysisDay(d,report,sales),{d:'2027-01-01',std:100,total:100,mh:100,amount:30000000}]
 const [w]=analysisGroups(rows,'week')
 assert.equal(w.mh,100*1150/1700)
 assert.equal(w.amount,150)
 assert.deepEqual(analysisGroups(rows,'month').map(x=>x.mh),[65.625,100])
})
test('Weekly profit includes adjustments, retains losses and avoids missing cost as zero',()=>{
 const profit=new Function('workDateCosts','revenueFor','sum',
  src.slice(src.indexOf('function analysisProfit('),src.indexOf('let analysisCharts'))+';return analysisProfit')
 const group=analysisGroups([{d,amount:100e6}],'week')[0]
 const compute=total=>profit(()=>({total}),(_a,_b,v)=>({total:v+5e6}),xs=>xs.reduce((a,b)=>a+b,0))
 assert.equal(compute(110e6)(group).profit,-5)
 assert.equal(compute(105e6)(group).profit,0)
 assert.equal(compute(null)(group).profit,null)
 assert.equal(compute(100e6)({...group,sales:0}).profit,null)
})

const helpers=new Function('sum','forecastModel','dailyCosts','revenueFor','unitLabor',
 src.slice(src.indexOf('function staffAtWork('))+';return {staffAtWork,modelMix,weeklyPlan,productivity}')(
 xs=>xs.reduce((a,b)=>a+b,0),x=>x.toUpperCase(),()=>({total:1200}),(_a,_b,x)=>({total:x}),()=>12)
test('Attendance groups count workers across shifts, omitting absences',()=>{
 const rows=[0,1,2,3].map(type=>({type,working:type+1,off:10}))
 assert.deepEqual(helpers.staffAtWork({allRows:rows,rows:rows.slice(0,1)},x=>x),[1,2,3,4])
 assert.equal(helpers.staffAtWork(null,x=>x),null)
})
test('Hourly profit includes machines but OT ratio excludes them',()=>{
 const x=helpers.productivity({normal:8,ot:2,auto:10,total:20,n:100,amount:1000})
 assert.deepEqual([x.revenueMH,x.costMH,x.profitMH,x.profitEA,x.otRate],[50,60,-10,-2,20])
 assert.equal(helpers.productivity({normal:0,ot:0,total:0}).otRate,null)
})
test('Model mix sums repeated models and preserves totals in Other',()=>{
 const outputs=Array.from({length:9},(_,i)=>({model:'m'+i,output:i+1}))
 const result=helpers.modelMix([{outputs},{outputs:[{model:'M0',output:20}]}],'outputs')
 assert.deepEqual(result[0],['M0',21])
 assert.deepEqual(result.at(-1),['Khác',5])
 assert.equal(result.reduce((n,x)=>n+x[1],0),65)
})
test('Weekly totals preserve zero and distinguish missing Line Confirm',()=>{
 assert.deepEqual(helpers.weeklyPlan([{plan:0,n:0},{plan:5,n:6}]),[5,6])
 assert.deepEqual(helpers.weeklyPlan([{plan:null,n:7}]),[null,7])
})
test('Weekly actual retains six shifts when Sunday has no KPI and payroll OT',()=>{
 const days=Array.from({length:6},()=>({plan:35000,n:33000,reportedQty:32000}))
 const sunday={ot:74,offDay:true,plan:0,reportedQty:0}
 assert.deepEqual(helpers.weeklyPlan([...days,sunday]),[210000,198000])
 assert.deepEqual(helpers.weeklyPlan([...days,{plan:400}]),[210400,198000])
 assert.deepEqual(helpers.weeklyPlan([{plan:1}]),[1,null])
 assert.deepEqual(helpers.weeklyPlan([{plan:0,n:0,reportedQty:42}]),[0,0])
 assert.deepEqual(helpers.weeklyPlan([{plan:20,outputs:[{output:8},{output:9}],reportedQty:15},{plan:2,reportedQty:3}]),[22,20])
})

test('Analysis uses Overview contract groups across shifts and preserves attendance totals',()=>{
 const tower=readFileSync(new URL('../src/tower.js',import.meta.url),'utf8')
 const group=new Function(tower.slice(tower.indexOf(' function staffGroup('),tower.indexOf(' function staffing('))+';return staffGroup')()
 const rows=['CT','Thời vụ dài hạn','TVNH','SV','Thời vụ ngắn hạn'].map((type,i)=>({type,working:[344,230,20,61,28][i],off:3}))
 const counts=helpers.staffAtWork({allRows:rows},group)
 assert.deepEqual(counts,[344,230,48,61])
 assert.equal(counts.reduce((a,b)=>a+b),683)
 assert.deepEqual(helpers.staffAtWork({rows:rows.slice(0,1)},group),[344,0,0,0])
})
