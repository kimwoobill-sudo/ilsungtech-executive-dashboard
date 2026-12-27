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
