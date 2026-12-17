import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const project=new Function('data','dates','index',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')(
 {'2026-12-01':[100,60,20],'2026-12-02':[110,70,30]},
 (a,b)=>[a],d=>Date.parse(d)/86400000)
const week=(day,qty)=>({days:[{day,qty}]})
const run=(d,weeks,outputs={'2026-12-01':100,'2026-12-02':0})=>project(d,d,weeks,outputs)[0]

test('keep real wages, skip zero reference, scale each wage category',()=>{
 assert.deepEqual(run('2026-12-02',[]).base,[110,70,30])
 assert.deepEqual(run('2026-12-08',[week('2026-12-01',50)]).base,[50,30,10])
 assert.equal(run('2026-12-08',[week('2026-12-01',50)],{}).base,null)
})
test('nearest same weekday, earlier week on ties, explicit zero preserved',()=>{
 const weeks=[week('2026-12-15',150),week('2026-12-01',100)]
 assert.equal(run('2026-12-08',weeks).qty,100)
 assert.equal(run('2026-12-22',weeks).qty,150)
 assert.equal(run('2026-12-08',[...weeks,week('2026-12-08',0)]).qty,0)
 assert.equal(run('2026-12-08',[]).qty,null)
})
