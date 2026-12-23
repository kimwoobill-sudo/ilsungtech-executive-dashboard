import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const make=new Function('data','dailyCosts',src.slice(src.indexOf('function unitLabor('),src.indexOf('function laborRows('))+';return unitLabor')
test('per-unit labor includes loaded wages and insurance once, excludes fixed and meals',()=>{
 const d='2026-12-16',gaps=[]
 const calc=make({[d]:[10,20,30]},()=>({cost:[100,500,20,60],gaps}))
 assert.equal(calc(d,4),30)
 assert.equal(calc(d,0),null)
 assert.equal(calc('2026-12-17',4),null)
 gaps.push('Suất ăn')
 assert.equal(calc(d,4),30)
 gaps.push('Bảo hiểm')
 assert.equal(calc(d,4),null)
})

test('payroll combines insurance once and shares use adjusted revenue',()=>{
 const {costGroups,costShare}=new Function('rate',src.slice(src.indexOf('function costGroups('),src.indexOf('function costChart('))+';return {costGroups,costShare}')(x=>x)
 const raw=[19678000,13000000,1300000,1300000]
 const grouped=costGroups(raw)
 assert.deepEqual(grouped,[20978000,13000000,1300000])
 assert.equal(grouped.reduce((a,b)=>a+b),raw.reduce((a,b)=>a+b))
 assert.equal(costShare(grouped[0],425000000).toFixed(2),'4.94')
 for(const revenue of [null,undefined,0])assert.equal(costShare(100,revenue),'—')
})
