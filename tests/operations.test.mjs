import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const op=new Function('sum',readFileSync('src/operations.js','utf8')+';return operations')(a=>a.reduce((s,n)=>s+n,0))
test('reject duplicates and inconsistent counts',()=>{
 for(const [i,rows] of [[0,[['A',10,11]]],[0,[['A',10,1],['a',20,0]]],[1,[['M',1,2,4]]],[2,[['HR',10,8,9]]]])assert.throws(()=>op.parse(i,rows))
})
test('weighted defects and absent denominators',()=>{
 assert.equal(op.qualityRate([['A',10,0,10,1],['B',0,0,90,0]]),1)
 assert.equal(op.qualityRate([]),null)
 assert.equal(op.staffInfo([['A',10,0,0]]).attendance,null)
 assert.equal(op.lossInfo(op.parse(1,[['X',2,4,3]])).end,3)
})
