import test from 'node:test'
import assert from 'node:assert/strict'
import {autoPlan} from '../supabase/functions/production/auto.mjs'
const d='2026-12-31'
const row={parent:'MFG-PP-2026-00602',plan_date:d,planned_qty:100,produced_qty:23,custom_gmes_master_line:'ILS_BLOCK3C EXP',model:'A',custom_gmes_po:'001',custom_gmes_price:10,prod_revenue:230}
const parse=(...rows)=>autoPlan({rows,total:rows.length},d,d,row.parent).rows
test('isolates selected document and keeps completed production and raw line',()=>{
 const out=parse({...row,status:'Completed'}, {...row,parent:'other'},{...row,plan_docstatus:2})
 assert.deepEqual(out,[{date:d,plan:row.parent,line:'ILS_BLOCK3C EXP',model:'A',target:100,output:23,po:'001',revenue:230}])
})
test('rejects incomplete ranges and missing counts instead of displaying zero',()=>{
 assert.throws(()=>parse({...row,produced_qty:null}))
 assert.throws(()=>parse({...row,plan_date:'2027-01-01'}))
 assert.throws(()=>autoPlan({rows:[],total:1},d,d))
 assert.deepEqual(autoPlan({rows:[],total:0},d,d).rows,[])
})
test('unpriced output and zero remain distinct',()=>{
 const rows=parse({...row,custom_gmes_price:null},{...row,produced_qty:0})
 assert.equal(rows[0].revenue,null)
 assert.equal(rows[1].revenue,0)
})
