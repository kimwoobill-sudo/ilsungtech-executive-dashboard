// Only return fields needed to reconcile Production Plan. Each row is one PO.
export function autoPlan(plans,start,end,documentId=''){
 if(!Array.isArray(plans?.rows)||plans.total!==plans.rows.length)throw Error('Partial Production Plan')
 const rows=[]
 for(const r of plans.rows){
  if(r.plan_docstatus===2||documentId&&r.parent!==documentId)continue
  if(!r.parent||!r.plan_date||r.plan_date<start||r.plan_date>end||
   ![r.planned_qty,r.produced_qty].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid Production Plan')
  rows.push({date:r.plan_date,plan:r.parent,po:r.custom_gmes_po||'—',
   line:r.custom_gmes_master_line||r.custom_line||'Chưa gán line',model:r.model||r.item_code||'Chưa gán model',
   target:r.planned_qty,output:r.produced_qty,
   revenue:r.produced_qty===0?0:r.custom_gmes_price>0&&Number.isFinite(r.prod_revenue)?r.prod_revenue:null})
 }
 if(documentId&&!rows.length)throw Error('Plan unavailable')
 return {start,end,rows}
}
