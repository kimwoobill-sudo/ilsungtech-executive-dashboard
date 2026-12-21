import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const project=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')(
 {'2026-12-01':[100,60,20],'2026-12-02':[110,70,30]},
 (a,b)=>[a],d=>Date.parse(d)/86400000,()=>true)
const week=(day,qty)=>({days:[{day,qty}]})
const run=(d,weeks,outputs={'2026-12-01':100,'2026-12-02':0})=>project(d,d,weeks,outputs)[0]

test('keep uploaded wages; missing wages repeat previous week without production scaling',()=>{
 assert.deepEqual(run('2026-12-02',[]).base,[110,70,30])
 assert.deepEqual(run('2026-12-08',[week('2026-12-01',50)]).base,[110,70,30])
 assert.deepEqual(run('2026-12-08',[week('2026-12-01',50)],{}).base,[110,70,30])
})
test('nearest same weekday, earlier week on ties, explicit zero preserved',()=>{
 const weeks=[week('2026-12-15',150),week('2026-12-01',100)]
 assert.equal(run('2026-12-08',weeks).qty,100)
 assert.equal(run('2026-12-22',weeks).qty,150)
 assert.equal(run('2026-12-08',[...weeks,week('2026-12-08',0)]).qty,0)
 assert.equal(run('2026-12-08',[]).qty,null)
})

test('ERP daily actuals override plans; uploaded W52 wins and missing W53 keeps fallback',()=>{
 const dateRange=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>new Date(Date.parse(a)+i*86400000).toISOString().slice(0,10))
 const wages={'2026-12-21':[100,60,20]}
 const make=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')
 const project=make(wages,dateRange,d=>Date.parse(d)/86400000,()=>true)
 const blend=new Function(src.slice(src.indexOf('function forecastRows('),src.indexOf('async function loadLedger('))+';return forecastRows')()
 const actual=new Map([['2026-12-21',{d:'2026-12-21',qty:7,amount:123,actual:true}]])
 const weeks=[week('2026-12-21',99),week('2026-12-22',50)]
 const rows=project('2026-12-21','2026-12-29',weeks,{'2026-12-21':7},actual)
 assert.equal(rows[0].qty,7)
 assert.deepEqual(rows[0].base,[100,60,20])
 assert.equal(rows.find(r=>r.d==='2026-12-22').qty,50)
 assert.equal(rows.find(r=>r.d==='2026-12-29').qty,50)
 const result=blend(rows,{actual,price:10})
 assert.equal(result[0].amount,123)
 assert.equal(result[0].actual,true)
 assert.equal(result.find(r=>r.d==='2026-12-22').amount,500)
 assert.equal(result.find(r=>r.d==='2026-12-29').amount,500)
 // A known zero is actual; absence of actuals leaves the uploaded plan in use.
 actual.set('2026-12-22',{d:'2026-12-22',qty:0,amount:0})
 const zero=blend(project('2026-12-22','2026-12-22',weeks,{},actual),{actual,price:10})[0]
 assert.equal(zero.qty,0);assert.equal(zero.amount,0)
})

test('reconciled actual revenue is shared by actual and forecast, including today',async()=>{
 const days=['2026-12-01','2026-12-02']
 const monthly={amount:333,qty:3,missing:0,daily:[{date:days[0],amount:111},{date:days[1],amount:222}]}
 const calls=[]
 const api=async(d,force,filter)=>{
  calls.push([d,filter.period])
  return {revenue:filter.period==='month'?monthly:{qty:d===days[0]?1:2,amount:d===days[0]?111:222}}
 }
 const read=new Function('api','dates','sum',src.slice(src.indexOf('async function actualRevenueRows('),src.indexOf('function forecastRows('))+';return actualRevenueRows')(api,()=>days,x=>x.reduce((a,b)=>a+b,0))
 const actual=await read(days[0],days[1],()=>true)
 const forecast=await read(days[0],days[1],()=>true,monthly)
 assert.deepEqual(actual,forecast)
 assert.equal(forecast.rows.at(-1).amount,222)
 assert.equal(forecast.rows.at(-1).available,true)
 assert.equal(calls.filter(([,p])=>p==='month').length,1)
})

test('W52 repeats Dec19 wages; partial current-week wages and output changes cannot change reference',()=>{
 const data={'2026-12-18':[90,50,30],'2026-12-19':[100,60,40],'2026-12-20':[0,0,0],'2026-12-21':[1,2,3]}
 const range=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>new Date(Date.parse(a)+i*86400000).toISOString().slice(0,10))
 const project=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')(data,range,d=>Date.parse(d)/86400000,d=>new Date(d).getUTCDay()!==0)
 const weeks=[{days:[{day:'2026-12-22',qty:10},{day:'2026-12-23',qty:1000},{day:'2026-12-24',qty:0},{day:'2026-12-25',qty:20},{day:'2026-12-26',qty:50},{day:'2026-12-27',qty:0}]}]
 const rows=project('2026-12-21','2026-12-27',weeks,{})
 assert.deepEqual(rows[0].base,[1,2,3])
 for(const row of rows.slice(1,6)){assert.equal(row.ref,'2026-12-19');assert.deepEqual(row.base,[100,60,40])}
 assert.deepEqual(rows.at(-1).base,[0,0,0])
 assert.equal(rows.at(-1).ref,null)
 // Uploaded actual zero remains zero; it is never replaced with the reference.
 data['2026-12-23']=[0,0,0]
 assert.deepEqual(project('2026-12-23','2026-12-23',weeks,{})[0].base,[0,0,0])
 const empty=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')({},range,d=>Date.parse(d)/86400000,()=>true)
 assert.equal(empty('2026-12-22','2026-12-22',weeks,{})[0].base,null)
})
