// One GMES result per Plan Date. Missing days are distinct from confirmed zero EA.
export function productionSnapshot(date,rows,standards){
 const items=rows.filter(r=>r.date===date)
 let output=0,target=0
 for(const r of items){
  if(![r.output,r.target].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid GMES quantity')
  output+=r.output
  target+=r.target
 }
 return {date,rows:items,hours:[],shift:'All',version:2,forecastAvailable:true,
  kpi:items.length?{output,target,eff_st:finalST(items,standards?.filter(r=>r.date===date))}:null}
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
   daily.set(day,productionSnapshot(day,source.rows,source.standards))
  }
  return daily.get(day)
 }
}

const normalize=value=>String(value??'').trim().toUpperCase().replace(/\s+/g,'')
export const modelKey=value=>normalize(String(value??'').trim().replace(/\s+AUTO$/i,''))
const pair=r=>JSON.stringify([r.date,normalize(r.line).replace(/^LINE0+(?=\d)/,'LINE'),modelKey(r.model)])
export function finalST(rows,standards){
 if(!standards?.length||!rows.length)return null
 const pairs=new Set(standards.map(pair))
 let output=0
 for(const row of rows){
  if(!row.output)continue
  if(!pairs.has(pair(row)))return null
  output+=row.output
 }
 const capacity=standards.reduce((n,r)=>n+r.uph*r.minutes/60,0)
 return capacity>0&&Number.isFinite(capacity)?Math.round(output*1000/capacity)/10:null
}
