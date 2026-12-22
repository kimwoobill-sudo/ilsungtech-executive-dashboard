import test from 'node:test'
import assert from 'node:assert/strict'
import {qualityPayload,pendingPayload,manpowerPayload} from '../supabase/functions/production/operations.mjs'

const date='2026-01-15',start='2026-01-01'
const loss=()=>({from_date:start,to_date:date,opening:{amount:100},issued:{amount:20},saving:{amount:5},adjust:{amount:-2},offset:{amount:3},current:{amount:110},counted_from:start,generated_at:date,codes:[{code:'A',name:'Part',kind:'material',models:'M1',opening:100,issued:20,saving:5,adjust:-2,remaining:110,remaining_qty:11}],trend:[{from:start,to:date,current:null,issued:20}]})

test('daily loss comes from the selected date and preserves missing or ambiguous values',()=>{
 const value=loss()
 value.series=[{key:'2026-01-01',issued:{amount:3}},{key:date,issued:{amount:7.5}}]
 assert.equal(pendingPayload(value,start,date).dailyIssued,7.5)
 assert.deepEqual(pendingPayload(value,start,date).series,[{date:'2026-01-01',issued:3,current:null},{date,issued:7.5,current:null}])
 value.series.push({key:date,issued:{amount:1}})
 assert.equal(pendingPayload(value,start,date).dailyIssued,null)
 value.series=[{key:date,issued:{}}]
 assert.equal(pendingPayload(value,start,date).dailyIssued,null)
})
const row=()=>({department:'Assembly',employment_type:'CT',shift:'Day',work_qty:8,off_qty:2})
const matrix=()=>({snapshot_date:date,rows:[row()]})
const standard=(target=12)=>({plan_date:date,totals:{missing_line_shifts:0,standard_mp_total:target}})

test('pending preserves signed adjustments, row quantities, unavailable trend and saving warning',()=>{
 const input=loss();input.saving_error=true
 const result=pendingPayload(input,start,date)
 assert.equal(result.totals.current,110)
 assert.equal(result.totals.adjust,-2)
 assert.equal(result.codes[0].qty,11)
 assert.equal(result.trend[0].current,null)
 assert.ok(result.warning)
 assert.equal(pendingPayload(loss(),start,date).warning,null)
})

test('pending rejects mismatched periods, non-finite amounts and unbalanced totals',()=>{
 assert.throws(()=>pendingPayload(loss(),start,'2026-01-16'))
 assert.throws(()=>pendingPayload({...loss(),from_date:'2025-12-01'},start,date))
 for(const value of [NaN,Infinity,'20'])assert.throws(()=>pendingPayload({...loss(),issued:{amount:value}},start,date))
 assert.throws(()=>pendingPayload({...loss(),current:{amount:999}},start,date))
 assert.throws(()=>pendingPayload({...loss(),codes:{}},start,date))
})

test('manpower computes attendance and keeps zero distinct from missing values',()=>{
 const result=manpowerPayload(matrix(),date,standard())
 assert.equal(result.working,8);assert.equal(result.off,2)
 assert.equal(result.active,10);assert.equal(result.attendance,80)
 assert.equal(result.target,12);assert.equal(result.warning,null)
 const empty=manpowerPayload({snapshot_date:date,rows:[]},date,standard(0))
 assert.equal(empty.active,0);assert.equal(empty.attendance,null)
 assert.equal(empty.target,0);assert.equal(empty.warning,null)
})

test('manpower distinguishes unavailable standards API from incomplete standards',()=>{
 const missing=manpowerPayload(matrix(),date)
 const failed=manpowerPayload(matrix(),date,null,true)
 assert.equal(missing.target,null);assert.equal(failed.target,null)
 assert.ok(missing.warning);assert.ok(failed.warning)
 assert.notEqual(missing.warning,failed.warning)
 for(const value of [{...standard(),plan_date:start},{...standard(),totals:{missing_line_shifts:1,standard_mp_total:12}}]){
  assert.equal(manpowerPayload(matrix(),date,value).target,null)
 }
})

test('manpower rejects invalid dates, negative/fractional counts and invalid targets',()=>{
 assert.throws(()=>manpowerPayload(matrix(),start))
 for(const key of ['work_qty','off_qty'])for(const value of [-1,1.5,Infinity,'8']){
  assert.throws(()=>manpowerPayload({snapshot_date:date,rows:[{...row(),[key]:value}]},date))
 }
 for(const value of [-1,NaN,Infinity,'12'])assert.throws(()=>manpowerPayload(matrix(),date,standard(value)))
 // A fractional staffing standard may represent an FTE; do not round it.
 assert.equal(manpowerPayload(matrix(),date,standard(12.5)).target,12.5)
})

test('manpower rejects overflow within either aggregate and combined headcount',()=>{
 const max=Number.MAX_SAFE_INTEGER
 for(const rows of [
  [{...row(),work_qty:max,off_qty:0},row()],
  [{...row(),work_qty:0,off_qty:max},row()],
  [{...row(),work_qty:max,off_qty:1}]
 ])assert.throws(()=>manpowerPayload({snapshot_date:date,rows},date))
})

test('OQC weights by inspected units and preserves missing denominators',()=>{
 const rows=[{line:'A',inspected:10,defective:2},{line:'B',inspected:90,defective:0},{line:'C',inspected:0,defective:0}]
 const q=qualityPayload({date,rows},date)
 assert.equal(q.rate,2)
 assert.deepEqual(q.rows.map(r=>r.rate),[20,0,null])
 assert.equal(qualityPayload({date,rows:[]},date).rate,null)
})
test('OQC rejects invalid dates, duplicates, impossible counts and overflow',()=>{
 const row={line:'A',inspected:2,defective:1}
 for(const patch of [{line:' a '},{line:' '},{inspected:0},{defective:-1},{inspected:2.2},{inspected:Number.MAX_SAFE_INTEGER}]){
  assert.throws(()=>qualityPayload({date,rows:[row,{...row,line:'B',...patch}]},date))
 }
 assert.throws(()=>qualityPayload({date:start,rows:[]},date))
})
test('pending rejects explicit non-USD currency',()=>{
 assert.throws(()=>pendingPayload({...loss(),currency:'VND'},start,date))
})


test('closing report retains quantities and unknown unit without inventing currency',()=>{
 const value=loss()
 value.period='closing'
 Object.assign(value.codes[0],{opening_qty:10,issued_qty:3,saving_qty:1,adjust_qty:-1,remaining_qty:11,price:9.39})
 const result=pendingPayload(value,start,date)
 assert.equal(result.currencyConfirmed,false)
 assert.deepEqual([result.codes[0].openingQty,result.codes[0].issuedQty,result.codes[0].savingQty,result.codes[0].adjustQty,result.codes[0].qty,result.codes[0].price],[10,3,1,-1,11,9.39])
 assert.equal(result.codes[0].unit,null)
 assert.throws(()=>pendingPayload({...value,period:'day'},start,date))
 assert.throws(()=>pendingPayload({...value,offset:null},start,date))
 assert.throws(()=>pendingPayload({...value,codes:[{...value.codes[0],price:Infinity}]},start,date))
})

test('saving split is allowlisted and reconciled against the USD total',()=>{
 const input=loss()
 input.saving_breakdown={qc_rework:{amount:1.25},vendor_support:2.25,unplan_samsung:1.5,private:'secret'}
 assert.deepEqual(pendingPayload(input,start,date).savingParts,{rework:1.25,vendor:2.25,unplan:1.5})
 input.saving_breakdown.vendor_support=3
 assert.equal(pendingPayload(input,start,date).savingParts,null)
 delete input.saving_breakdown
 input.saving_details=[{type:'Vendor Support',amount:2},{type:'QC Rework',amount:1},{type:'Unplan Samsung',amount:2}]
 assert.equal(pendingPayload(input,start,date).savingParts.vendor,2)
 input.saving_error=true
 assert.equal(pendingPayload(input,start,date).savingParts,null)
})
test('missing optional loss amounts require a balanced closing value',()=>{
 const input=loss()
 delete input.adjust
 delete input.offset
 assert.throws(()=>pendingPayload(input,start,date))
 input.current.amount=115
 const {totals}=pendingPayload(input,start,date)
 assert.equal(totals.adjust,0)
 assert.equal(totals.offset,0)
})

test('ERP key-based savings reconcile positive usage once and retain unknown subtotals',()=>{
 const input=loss()
 input.saving_by_type=[{key:'Claim Fee',amount:3.25,qty:100}]
 input.saving_total={amount:3.25}
 input.positive_used={amount:1.75}
 const parts=()=>pendingPayload(input,start,date).savingParts
 assert.deepEqual(parts(),{claim:3.25,positive:1.75})
 input.positive_used.amount=2
 assert.equal(parts(),null)
 input.saving_by_type.push({key:'Unplan Samsung',amount:1},{key:'extra',amount:.75})
 assert.deepEqual(parts(),{claim:3.25,unplan:1,other:.75})
 input.saving_error=true
 assert.equal(parts(),null)
})

test('closing saving uses matched subtotals plus positive usage when gross includes unmatched items',()=>{
 const input=loss()
 input.saving_total={amount:7}
 input.positive_used={amount:1}
 input.saving_by_type=[{key:'Claim Fee',amount:3,matched:2},{key:'Rework QC',amount:4,matched:2}]
 const report=pendingPayload(input,start,date)
 assert.deepEqual(report.savingParts,{claim:2,rework:2,positive:1})
 assert.deepEqual(report.savingCheck,{version:3,status:'matched_positive',groups:2,matched:4,amount:7,positive:1})
 delete input.saving_by_type[0].matched
 const partial=pendingPayload(input,start,date)
 assert.equal(partial.savingParts,null)
 assert.equal(partial.savingCheck.status,'mismatch')
 assert.equal(partial.savingCheck.matched,undefined)
})

test('pending forwards available daily material structure and code line without inventing missing values',()=>{
 const input=loss()
 input.series=[{key:date,current:{amount:110,rear:80,vl:30},issued:{amount:20},saving:{amount:5}}]
 input.codes[0].line='L01'
 const result=pendingPayload(input,start,date)
 assert.deepEqual(result.series,[{date,issued:20,current:110,rear:80,vl:30,saving:5}])
 assert.equal(result.codes[0].line,'L01')
 const missing=pendingPayload(loss(),start,date)
 assert.equal(missing.codes[0].line,null)
})

test('ERP Daily loss line buckets and positive left use the report fields without revaluing quantities',()=>{
 const input=loss()
 input.period='custom'
 input.daily={series:[{key:'2026-01-02',by_line:{'Line 4A':12.5,'Line 5':0}},{key:'2026-02-01',by_line:{'Line 4A':99}}]}
 input.positive_rows=[{code:'REAR',name:'Rear',model:'S958',kind:'rear',file_date:'2025-12-31',left:2626,state:'Còn dương',amount:1243,qty:1502},{code:'OLD',left:400,state:'Theo file mới'},{code:'EMPTY',left:0,state:'Hết dương'}]
 const result=pendingPayload(input,start,date)
 assert.deepEqual(result.lineDaily,[{date:'2026-01-02',line:'Line 4A',amount:12.5},{date:'2026-01-02',line:'Line 5',amount:0}])
 assert.deepEqual(result.positiveCodes,[{code:'REAR',name:'Rear',models:'S958',kind:'rear',qty:2626,fileDate:'2025-12-31',value:null}])
 assert.equal(pendingPayload(loss(),start,date).positiveCodes,null)
 input.daily.series[0].by_line['Line 4A']=NaN
 assert.throws(()=>pendingPayload(input,start,date))
})

 test('remaining surplus USD comes only from ERP left_amount, never used saving money',()=>{
 const input=loss(); input.positive_rows=[{code:'R',name:'Rear',model:'M',kind:'rear',file_date:start,left:100,state:'Còn dương',amount:500,qty:10,left_amount:12.5}]
 assert.equal(pendingPayload(input,start,date).positiveCodes[0].value,12.5)
 delete input.positive_rows[0].left_amount
 assert.equal(pendingPayload(input,start,date).positiveCodes[0].value,null)
 input.positive_rows[0].left_amount=-1
 assert.throws(()=>pendingPayload(input,start,date))
 })
