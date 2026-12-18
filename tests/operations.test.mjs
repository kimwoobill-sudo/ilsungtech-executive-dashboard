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
test('quality line filters combine accent-insensitive names and strictly exceeded thresholds',()=>{
 const rows=[['Line Một',.4,.5,1000,4],['Line Hai',0,1.2,2000,0],['Line Ba',.3,1,1000,3],['Chỉ tỷ lệ',.2,-1,null,null]]
 const original=JSON.stringify(rows),goals=[65,.3,1]
 assert.deepEqual(op.selectQuality(rows,goals,'line mot',true),[rows[0]])
 assert.deepEqual(op.selectQuality(rows,goals,'',true),rows.slice(0,2))
 assert.deepEqual(op.selectQuality(rows,goals,'chi ty le'),[rows[3]])
 assert.deepEqual(op.selectQuality(rows,goals,'Line Ba',true),[])
 assert.equal(JSON.stringify(rows),original)
})
test('quality total preserves true zero and does not average ratio-only lines',()=>{
 assert.equal(op.qualityRate([['A',0,-1,100,0]]),0)
 assert.equal(op.qualityRate([['A',1,-1,100,1],['B',0,-1,900,0]]),.1)
 assert.equal(op.qualityRate([['A',1,-1,100,1],['B',.2,-1,null,null]]),null)
 assert.equal(op.qualityRate([['A',-1,-1,0,0]]),null)
})

test('material deadlines are relative to the snapshot and cleared balances take priority',()=>{
 const state=(plan,closed=0)=>op.issue(1,['M',3,2,closed,plan],100)
 assert.equal(state(0),'Chưa có kế hoạch')
 assert.equal(state(99),'Quá hạn')
 assert.equal(state(100),'Đến hạn')
 assert.equal(state(101),'Còn hạn')
 assert.equal(state(99,5),'Đã xử lý')
})
test('department staffing compares attendance to target, not roster',()=>{
 assert.deepEqual([4,5,6].map(w=>op.issue(2,['A',5,10,w])),['Thiếu người','Đủ người','Dư người'])
})
