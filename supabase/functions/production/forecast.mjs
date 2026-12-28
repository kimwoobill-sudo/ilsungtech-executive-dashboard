const key=s=>String(s??'').trim().toUpperCase()
export function nearestBCD(report,start,productionDay=new Date(Date.now()-3600000).toISOString().slice(0,10)){
 const current=new Date(Date.parse(productionDay)-((new Date(productionDay).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10)
 const distance=w=>Math.abs(Date.parse(w)-Date.parse(start))
 const confirmed=(report.weeks??[]).filter(w=>w.source==='confirm').map(w=>w.week_start)
  .filter(w=>/^20\d\d-\d\d-\d\d$/.test(w))
 if(confirmed.includes(start))return start
 if(confirmed.includes(current))return current
 return confirmed.sort((a,b)=>distance(a)-distance(b)||a.localeCompare(b))[0]
}
export function factoryWeek(start,report,plans){
 const source=report?.selected
 const days=Array.from({length:7},(_,i)=>new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10))
 const bcd=[]
 for(const r of report?.detail.rows??[]){
  if(key(r.vendor)!=='IL SUNG TECH')continue
  if(!Number.isSafeInteger(r.qty)||r.qty<0)throw Error('Invalid BCD quantity')
  if(!r.qty)continue
  const weights=days.map((_,i)=>{
   const d=new Date(Date.parse(source)+86400000*i).toISOString().slice(0,10)
   return Math.max(0,r.days?.[d]?.[0]??0)
  })
  bcd.push({model:key(r.model),qty:r.qty,st:r.st_unit,weights})
 }
 const actuals=days.map(day=>({day,qty:0,amount:0,missing:0}))
 const orders=[]
 for(const r of plans.rows){
  if(r.plan_docstatus===2||!days.includes(r.plan_date))continue
  // Completed and TECO rows still contribute output, even without planned EA.
  const actual=actuals[days.indexOf(r.plan_date)]
  const qty=r.produced_qty
  if(!Number.isSafeInteger(qty)||qty<0)throw Error('Invalid Production Plan output')
  actual.qty+=qty
  if(qty>0){
   if(!Number.isFinite(r.custom_gmes_price)||r.custom_gmes_price<=0)actual.missing+=qty
   else {
    if(!Number.isFinite(r.prod_revenue)||r.prod_revenue<0)throw Error('Invalid production revenue')
    actual.amount+=r.prod_revenue
   }
  }
  if(r.planned_qty===0)continue
  if(!Number.isSafeInteger(r.planned_qty)||r.planned_qty<0)throw Error('Invalid plan')
  orders.push({day:r.plan_date,model:key(r.model)||key(r.item_code),qty:r.planned_qty,price:r.custom_gmes_price})
 }
 const price=report?.current?.price
 return {days,source,bcd,orders,actuals,bcdRate:Number.isFinite(price)&&price>0?price:null}
}
