// Only return fields needed to reconcile Production Plan. Each row is one PO.
export function autoPlan(plans,start,end,documentId=''){
 if(!Array.isArray(plans?.rows)||plans.total!==plans.rows.length)throw Error('Partial Production Plan')
 const rows=[]
 for(const r of plans.rows){
  if(r.plan_docstatus===2||documentId&&r.parent!==documentId)continue
  if(!r.parent||!r.plan_date||r.plan_date<start||r.plan_date>end||
   ![r.planned_qty,r.produced_qty].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid Production Plan')
  rows.push({date:r.plan_date,plan:r.parent,po:r.custom_gmes_po||'—',
   masterLine:String(r.custom_gmes_master_line??'').trim()||'—',itemCode:r.item_code||'—',
   line:String(r.custom_routing??'').trim()||'Chưa gán Routing',model:r.model||r.item_code||'Chưa gán model',
   target:r.planned_qty,output:r.produced_qty,
   revenue:r.produced_qty===0?0:r.custom_gmes_price>0&&Number.isFinite(r.prod_revenue)?r.prod_revenue:null})
 }
 if(documentId&&!rows.length)throw Error('Plan unavailable')
 return {start,end,rows}
}

// Match production_progress Final. Only the most recent TOTAL per crew and shift counts.
// Read standards only. Never use manually entered production quantities for Auto.
export async function loadStandards(read,start,end){
 const params=new URLSearchParams({
  fields:JSON.stringify(['plan_date','line','model','shift','team','uph_100','working_time','modified']),
  filters:JSON.stringify([['is_total','=',1],['plan_date','between',[start,end]],['shift','in',['Day','Night']]]),
  order_by:'modified asc, name asc',limit_page_length:'5000'
 })
 const [{data},master]=await Promise.all([
  read('resource/Actual%20Production?'+params),
  read('method/ilsungtech_erp.api.actual_production_input.get_master_data')
 ])
 if(!Array.isArray(data)||data.length>=5000)throw Error('Incomplete ST data')
 const names=new Map(master.message.models.map(m=>[m.id,m.name]))
 const latest=new Map()
 for(const r of data){
  const team=String(r.team||'').trim().toLowerCase().match(/^(?:ca |team )?([ac])$/)?.[1]||'other'
  const line=String(r.line||'').trim(),model=names.get(r.model)||r.model
  const key=JSON.stringify([r.plan_date,r.shift,team,line,model])
  latest.set(key,{date:r.plan_date,line,model,uph:r.uph_100,minutes:r.working_time})
 }
 return [...latest.values()].filter(r=>r.uph>0&&r.minutes>0)
}
