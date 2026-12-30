// One GMES result per Plan Date. Missing days are distinct from confirmed zero EA.
export function productionSnapshot(date,rows,standards){
 const items=rows.filter(r=>r.date===date)
 let output=0,target=0
 for(const r of items){
  if(![r.output,r.target].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid GMES quantity')
  output+=r.output
  target+=r.target
 }
 const coverage=stCoverage(items,standards?.filter(r=>r.date===date))
 return {date,coverage,rows:items,hours:[],shift:'All',version:2,forecastAvailable:true,
  kpi:items.length?{output,target,eff_st:coverage.excluded?null:coverage.value}:null}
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
export function stCoverage(rows,standards){
 const valid=(standards??[]).filter(r=>r.uph>0&&r.minutes>0&&r.line&&r.model)
 const pairs=new Set(valid.map(pair))
 const available=new Set(rows.filter(r=>r.line!=='Chưa gán Routing').map(pair))
 const issues=[]
 let output=0,excluded=0
 for(const row of rows){
  const reason=row.line==='Chưa gán Routing'?'Thiếu Routing':
   !standards?'Không tải được định mức':!pairs.has(pair(row))?'Thiếu UPH 100% hoặc giờ làm khớp line/model':''
  if(reason){
   issues.push({...row,reason})
   excluded+=row.output
  }else output+=row.output
 }
 // Partial ST uses only capacity for matched pairs. Full Final includes idle TOTAL rows.
 const capacity=valid.reduce((n,r)=>n+(excluded&&!available.has(pair(r))?0:r.uph*r.minutes/60),0)
 const value=rows.length&&capacity>0&&(!excluded||output>0)?Math.round(output*1000/capacity)/10:null
 return {value,output,excluded,issues,failed:!standards}
}
export function finalST(rows,standards){
 const c=stCoverage(rows,standards)
 return c.excluded?null:c.value
}
