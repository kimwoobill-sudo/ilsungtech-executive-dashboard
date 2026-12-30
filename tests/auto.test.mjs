import test from 'node:test'
import assert from 'node:assert/strict'
import {autoPlan} from '../supabase/functions/production/auto.mjs'
const d='2026-12-31'
const row={parent:'MFG-PP-2026-00602',plan_date:d,planned_qty:100,produced_qty:23,custom_gmes_master_line:'ILS_BLOCK3C EXP',custom_routing:'Line 4',model:'A',custom_gmes_po:'001',custom_gmes_price:10,prod_revenue:230}
const parse=(...rows)=>autoPlan({rows,total:rows.length},d,d,row.parent).rows
test('isolates selected document and keeps completed production and routing',()=>{
 const out=parse({...row,status:'Completed'}, {...row,parent:'other'},{...row,plan_docstatus:2})
 assert.deepEqual(out,[{date:d,plan:row.parent,masterLine:'ILS_BLOCK3C EXP',itemCode:'—',line:'Line 4',model:'A',target:100,output:23,po:'001',revenue:230}])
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

import {planReader} from '../src/auto-production.mjs'
test('shared production renderer uses GMES for day, month and crossing weeks without manual fallback',async()=>{
 const calls=[]
 const read=async(day,force,filter)=>{calls.push(filter.report);return {lineConfirm:30}}
 const month={start:'2026-12-01',end:d,rows:[{date:d,output:0,target:12},{date:d,output:4,target:6}]}
 const week={start:'2026-12-28',end:'2027-01-03',rows:[{date:d,output:99,target:99},{date:'2027-01-01',output:1,target:10}]}
 const get=planReader(read,d,month,week)
 assert.deepEqual((await get(d)).kpi,{output:4,target:18,eff_st:null})
 assert.equal((await get('2026-12-30')).kpi,null)
 assert.equal((await get('2027-01-01')).kpi.output,1)
 await assert.rejects(get('2026-11-29'))
 await assert.rejects(get(d,true,{shift:'Day'}))
 assert.equal((await get(d,true,{report:'line-confirm'})).lineConfirm,30)
 assert.deepEqual(calls,['line-confirm'])
})

import {loadStandards} from '../supabase/functions/production/auto.mjs'
import {finalST} from '../src/auto-production.mjs'
test('unmapped routing never substitutes the master or warehouse line',()=>{
 assert.equal(parse({...row,custom_routing:' ',custom_line:'Line 01'})[0].line,'Chưa gán Routing')
})
test('ST Final uses GMES EA and deduplicated TOTAL capacity per routing/model/team and shift',async()=>{
 const base={plan_date:d,line:'Line 04',model:'ID',shift:'Day',team:'Ca A',working_time:60,uph_100:100,output:999}
 const standards=await loadStandards(async path=>path.startsWith('resource')?
  {data:[{...base,team:'A',working_time:100},base,{...base,shift:'Night',team:'Ca C',working_time:30},{...base,line:'Line 2',uph_100:50}]}:
  {message:{models:[{id:'ID',name:'A'}]}},d,d)
 assert.equal(standards.length,3)
 assert.equal(finalST(parse(row,row),standards),23)
 assert.equal(finalST(parse({...row,produced_qty:0}),standards),0)
 assert.equal(finalST(parse({...row,custom_routing:'Line 8'}),standards),null)
 assert.equal(finalST(parse(row),null),null)
})

import {stCoverage} from '../src/auto-production.mjs'
test('unrouted output stays in PO totals and cannot inflate matched ST',()=>{
 const rows=parse({...row,produced_qty:10230},{...row,custom_routing:null,produced_qty:5607})
 const norms=[{date:d,line:'Line 4',model:'A',uph:2000,minutes:600},{date:d,line:'Line 2',model:'B',uph:500,minutes:120}]
 const result=stCoverage(rows,norms)
 assert.equal(result.value,51.2)
 assert.equal(result.excluded,5607)
 assert.equal(result.issues[0].masterLine,'ILS_BLOCK3C EXP')
 assert.equal(result.output+result.excluded,15837)
 assert.equal(finalST(rows,norms),null)
 assert.equal(stCoverage(rows,null).failed,true)
 assert.equal(stCoverage(rows,[]).value,null)
})
