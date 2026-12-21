import test from 'node:test'
import assert from 'node:assert/strict'
import {previousPlannedDay} from '../src/comparison.mjs'
test('comparison skips explicitly unplanned days and crosses month boundaries',async()=>{
 const seen=[]
 const date=await previousPlannedDay('2026-12-02',async d=>{seen.push(d);return {lineConfirm:d==='2026-11-30'?100:0}})
 assert.equal(date,'2026-11-30')
 assert.deepEqual(seen,['2026-12-01','2026-11-30'])
})
test('unavailable plans are not interpreted as days off',async()=>{
 assert.equal(await previousPlannedDay('2026-12-02',async()=>{throw Error()}),null)
})
