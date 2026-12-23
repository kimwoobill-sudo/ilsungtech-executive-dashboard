import test from 'node:test'
import assert from 'node:assert/strict'
import {lossAlerts,oqcAlerts,recentLosses} from '../src/action-alerts.mjs'

test('Loss groups USD before ranking, avoids double counting shared models',()=>{
 assert.deepEqual(lossAlerts([{line:'B',amount:6},{line:'A',amount:8},{line:'B',amount:4},{line:'C',amount:2},{line:'D',amount:1}]),[['B','10 USD'],['A','8 USD'],['C','2 USD']])
 assert.deepEqual(lossAlerts([{models:'A;B',issued:8},{models:'A;B3',kind:'rear',issued:5},{models:'X',issued:0}],true),[['Dùng chung nhiều model','8 USD'],['B3','5 USD']])
 assert.equal(lossAlerts(null),null)
})
test('OQC ranks occurrences, excludes zero and distinguishes missing counts',()=>{
 assert.deepEqual(oqcAlerts([{label:'X',ng:2,output:10},{label:'Y',ng:8,output:1000},{label:'Z',ng:0}]),[['Y','8 lỗi · 0,8%'],['X','2 lỗi · 20%']])
 assert.deepEqual(oqcAlerts([{line:'Y',defective:2,rate:10}]),[['Y','2 EA lỗi · 10%']])
 assert.equal(oqcAlerts([{rate:10}]),null)
 assert.deepEqual(oqcAlerts([{line:'1',ng:0}]),[])
})
test('profit below zero with positive revenue, three calendar days across month boundary',async()=>{
 const days=[]
 const result=await recentLosses('2027-01-01',async d=>{days.push(d);return {amount:493650000,missing:0}},(d,n)=>({profit:n-(d==='2026-12-31'?512340000:493650000)}))
 assert.deepEqual(days,['2027-01-01','2026-12-31','2026-12-30'])
 assert.deepEqual(result,{items:[['31/12/2026','-18.690.000 VND']],unknown:[]})
})
test('missing prices and failed reads do not hide other losses',async()=>{
 const result=await recentLosses('2026-12-23',async d=>{
  if(d.endsWith('23'))throw Error()
  return {amount:1,missing:d.endsWith('22')?3:0}
 },()=>({profit:-12,partial:true}))
 assert.deepEqual(result,{items:[['21/12/2026','-12 VND · Tạm tính']],unknown:['23/12/2026','22/12/2026']})
})
