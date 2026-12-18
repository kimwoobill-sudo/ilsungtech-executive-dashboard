// Daily OQC counts occurrences, not distinct defective products.
const count=value=>{
 if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid OQC count')
 return value
}
const label=value=>{
 if(typeof value!=='string'||value.length>300)throw Error('Invalid OQC label')
 return value.trim()||'Chưa xác định'
}
const ratio=(n,d)=>n!=null&&d>0?100*n/d:null
const sum=(rows,key)=>rows.reduce((total,row)=>count(total+row[key]),0)
const dayBefore=date=>new Date(Date.parse(date)-86400000).toISOString().slice(0,10)
function counters(r){
 const ng=count(r.ng),output=count(r.out),scrap=r.scrap==null?null:count(r.scrap)
 const matchedNg=r.mng==null?null:count(r.mng)
 if(matchedNg>ng)throw Error('Invalid matched OQC count')
 return {ng,output,matchedNg,scrapCount:scrap,rate:ratio(ng,output),scrap:ratio(scrap,output)}
}
function aggregate(rows){
 const output=sum(rows,'output'),ng=sum(rows,'ng'),scrapCount=sum(rows,'scrapCount')
 const matched=rows.filter(r=>r.matched)
 const matchedNg=sum(matched,'ng')
 const goal=output&&rows.every(r=>!r.output||r.goal!=null)
  ? rows.reduce((n,r)=>n+r.output*(r.goal??0),0)/output:null
 return {output,ng,matchedNg,scrapCount,rate:ratio(ng,output),scrap:ratio(scrapCount,output),goal}
}
function groups(rows,key,prior){
 const map=new Map()
 for(const row of rows){
  const name=row[key]
  if(!map.has(name))map.set(name,[])
  map.get(name).push(row)
 }
 return [...map].map(([name,items])=>{
  const old=prior&&Object.hasOwn(prior,name)?prior[name]:null
  const prev=old?.out!=null&&old.ng!=null?counters(old):null
  return {label:name,...aggregate(items),previous:prev?.rate??null,previousScrap:prev?.scrap??null}
 })
}
export function nativeQuality(m,date){
 if(m?.period!=='day'||m.from_date!==date||m.to_date!==date||!Array.isArray(m.rows))
  throw Error('Invalid OQC period')
 const previousDay=dayBefore(date)
 const prior=m.previous_from===previousDay&&m.previous_to===previousDay?m.previous:null
 const previous=prior?.ng!=null&&prior.out!=null?counters(prior):null
 const items=m.rows.map(r=>{
  if(r.date!==date)throw Error('Wrong OQC row date')
  const matched=r.match_status==='matched'
  const output=r.output==null&&!matched?0:count(r.output)
  const goal=m.targets_available===true&&!r.target_error&&Number.isFinite(r.target)&&r.target>=0&&r.target<=100?r.target:null
  return {team:label(r.team??''),line:label(r.line||r.production_line||''),model:label(r.model??''),
   output,ng:count(r.ng),scrapCount:count(r.scrap),matched,goal}
 })
 const rows=groups(items,'line',prior?.by_line).map(r=>({...r,line:r.label}))
 const models=groups(items,'model',prior?.by_model)
 const teams=groups(items,'team',prior?.by_team)
 const hours=(m.hourly??[]).map(r=>({label:label(r.key),...counters(r)}))
 const seen=new Set()
 const daily=(m.trend??[]).filter(r=>r.has!==false).map(r=>{
  if(!/^20\d\d-\d\d-\d\d$/.test(r.key)||!Number.isFinite(Date.parse(r.key))||
   new Date(r.key).toISOString().slice(0,10)!==r.key||r.key>date||seen.has(r.key))throw Error('Invalid OQC history')
  seen.add(r.key)
  return {date:r.key,goal:Number.isFinite(r.target)&&r.target>=0&&r.target<=100?r.target:null,...counters(r)}
 }).sort((a,b)=>a.date.localeCompare(b.date))
 const total=aggregate(items)
 const current=m.trend?.find(r=>r.key===date&&r.has!==false)
 // Do not mix totals from different refresh times.
 const aligned=current&&current.ng===total.ng&&current.out===total.output
 if(aligned&&current.mng!=null)total.matchedNg=count(current.mng)
 if(aligned&&m.targets_available===true&&Number.isFinite(current.target)&&current.target>=0&&current.target<=100)
  total.goal=current.target
 const defectGroups=aligned?Object.entries(current.by_group??{}).map(([name,n])=>({label:label(name),ng:count(n)})):[]

 const month=daily.filter(r=>r.date.slice(0,7)===date.slice(0,7)&&r.date<date)
 // A rolling window is not necessarily a complete month.
 const mtdRate=items.length&&month.length===Number(date.slice(-2))-1
  ?ratio(sum([...month,total],'ng'),sum([...month,total],'output')):null
 return {date,basis:'ng/output',...total,previous,previousRate:previous?.rate??null,mtdRate,
  rows,models,teams,hours,daily,items,defectGroups,
  scrapModels:models.map(r=>({label:r.label,rate:r.scrap,previous:r.previousScrap}))}
}

// Monthly rows must cover the complete range claimed by the requested month.
export function nativeQualityMonth(message,date,day){
 const start=date.slice(0,8)+'01'
 const last=new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7),0)).toISOString().slice(0,10)
 if(message?.period!=='month'||message.from_date!==start||message.to_date!==last||!Array.isArray(message.rows))throw Error('Invalid OQC month')
 const rows=message.rows.map(r=>{
  if(typeof r.date!=='string'||r.date<start||r.date>last||!/^20\d\d-\d\d-\d\d$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error('Invalid OQC month row')
  const matched=r.match_status==='matched'
  return {date:r.date,ng:count(r.ng),output:r.output==null&&!matched?0:count(r.output)}
 })
 const today=rows.filter(r=>r.date===date)
 // Reject snapshots that changed while the daily and monthly reports were loading.
 if(sum(today,'ng')!==day.ng||sum(today,'output')!==day.output)throw Error('OQC snapshots differ')
 const included=rows.filter(r=>r.date<=date)
 return ratio(sum(included,'ng'),sum(included,'output'))
}
