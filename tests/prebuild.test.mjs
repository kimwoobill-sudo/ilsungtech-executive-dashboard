import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const calc=new Function(src.slice(src.indexOf('function prebuildValues('),src.indexOf('async function readPrebuild('))+';return prebuildValues')()
test('prebuild compares raw revenue and never reduces the plan',()=>{
 assert.equal(calc(14330440037,14417873201.42).extra,87433164.42000008)
 assert.equal(calc(100,80).extra,0)
 assert.equal(calc(100,100).extra,0)
 assert.equal(calc(100,120,3).missing,3)
 assert.throws(()=>calc(100,NaN))
})
test('prebuild compares the same D-1 window and drops stale responses',async()=>{
 const calls=[]
 const factory=new Function('day','today','planRevenueRows','api','sum','prebuildValues',
 src.slice(src.indexOf('async function readPrebuild('),src.indexOf('function prebuildHTML('))+';return readPrebuild')
 const read=factory((d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10),'2026-12-31',
 async(a,b)=>{calls.push([a,b]);return {rows:[{amount:100}],missing:0}},
 async(d,f,filter)=>{calls.push([d,filter]);return {revenue:{amount:120,missing:2}}},
 xs=>xs.reduce((s,x)=>s+x,0),calc)
 const value=await read('2026-12-01','2026-12-31',()=>true)
 assert.equal(value.b,'2026-12-30')
 assert.equal(value.extra,20)
 assert.equal(value.missing,2)
 assert.equal(calls[0][1],calls[1][0])
 assert.equal(await read('2026-12-01','2026-12-31',()=>false),null)
 assert.deepEqual(await read('2027-01-01','2027-01-31',()=>true),{empty:true})
})
test('forecast shows a separate opportunity without promising shipment or adding it twice',()=>{
 const render=new Function('money','range',src.slice(src.indexOf('function prebuildHTML('),src.indexOf('async function planRevenueRows('))+';return prebuildHTML')(String,(a,b)=>a+'–'+b)
 const html=render({plan:100,actual:120,extra:20,a:'2026-12-01',b:'2026-12-30'},true)
 assert.match(html,/Cần đối chiếu PO/)
 assert.match(html,/Chưa cộng vào doanh thu/)
 assert.match(render({error:true}),/Chưa đọc đủ/)
})
