import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const build=new Function('api','revision','sum','fmt',src.slice(src.indexOf('async function lineGaps('),src.indexOf('let planMonth='))+';return lineGaps')
const sum=a=>a.reduce((v,n)=>v+n,0)
const day=(a,b)=>({kpi:{},rows:[{line:'A',output:a+b}],hours:[{label:'23h',output:a},...(b?[{label:'00h',output:b}]:[])]})
test('compare at common production hour even when previous day ran later',async()=>{
 const gaps=build(async()=>day(60,200),1,sum,String)
 assert.deepEqual(await gaps(day(45,0),day(60,200),1),['A ▼ 15 EA · 23h'])
 assert.deepEqual(await gaps(day(65,0),day(60,200),1),[])
 assert.deepEqual(await gaps(day(65,0),null,1),[])
 await assert.rejects(gaps(day(45,0),day(60,201),1))
})
