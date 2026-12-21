// Skip only days whose Line Confirm explicitly reports no plan.
export async function previousPlannedDay(date,read){
 for(let i=0;i<31;i++){
  date=new Date(Date.parse(date)-86400000).toISOString().slice(0,10)
  let plan
  try{plan=await read(date,false,{report:'line-confirm'})}catch{return null}
  if(!Number.isFinite(plan?.lineConfirm))return null
  if(plan.lineConfirm>0)return date
 }
 return null
}
