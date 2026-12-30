// One GMES result per Plan Date. Missing days are distinct from confirmed zero EA.
export function productionSnapshot(date,rows){
 const items=rows.filter(r=>r.date===date)
 let output=0,target=0
 for(const r of items){
  if(![r.output,r.target].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid GMES quantity')
  output+=r.output
  target+=r.target
 }
 return {date,rows:items,hours:[],shift:'All',version:2,forecastAvailable:true,
  kpi:items.length?{output,target,eff_st:null}:null}
}

// Only planning requests use the existing planning endpoints. Never substitute manual output.
export function planReader(read,date,month,week){
 const daily=new Map()
 return async (day,force,filter={})=>{
  if(filter.report==='line-confirm'||filter.report==='forecast')return read(day,force,filter)
  if(filter.report||filter.line||filter.model||filter.shift)throw Error('Unavailable GMES breakdown')
  if(filter.period==='month'){
   const {auto}=await read(day,false,{report:'auto',scope:'month'})
   return {date:day,start:auto.start,kpi:auto.rows.length?{output:auto.rows.reduce((n,r)=>n+r.output,0)}:null}
  }
  if(!daily.has(day)){
   const source=day>=month.start&&day<=date?month:week
   if(!source||day<source.start||day>source.end)throw Error('Outside GMES range')
   daily.set(day,productionSnapshot(day,source.rows))
  }
  return daily.get(day)
 }
}
