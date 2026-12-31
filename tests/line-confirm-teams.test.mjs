import test from 'node:test'
import assert from 'node:assert/strict'
import {lineConfirmTeams,hourlyGoals,scheduledMinutes} from '../src/production.mjs'
test('day confirmation follows crew C when A works nights',()=>{
 const plan=lineConfirmTeams({A:16428,C:0},'C')
 assert.deepEqual(plan,{C:16428,A:0})
 const goals=hourlyGoals({A:plan.C,C:plan.A},['08h','09h','10h'],'All',scheduledMinutes)
 assert.ok(goals.at(-1)>0)
})
test('normal schedule and explicit night zero remain valid',()=>{
 assert.deepEqual(lineConfirmTeams({A:12000,C:9000},'A'),{A:12000,C:9000})
 assert.deepEqual(lineConfirmTeams({A:0,C:100},'C'),{C:0,A:100})
 assert.throws(()=>lineConfirmTeams({A:12000},'C'))
})
