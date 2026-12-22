const number = v => { if (!Number.isFinite(v)) throw Error('Invalid ERP number'); return v }
const count = v => { number(v); if (v < 0 || !Number.isSafeInteger(v)) throw Error('Invalid ERP count'); return v }
const text = v => { if (typeof v !== 'string' || v.length > 300) throw Error('Invalid ERP label'); return v }
// Only send approved aggregate categories and reconciliation figures to the browser.
function reconcileSaving(m,total){
 const rows=Array.isArray(m.saving_by_type)?m.saving_by_type:[]
 const positive=m.positive_used?.amount
 const summary={version:3,groups:rows.length,positive:Number.isFinite(positive)?positive:null}
 const result=(status,savingParts=null)=>({savingParts,savingCheck:{...summary,status}})
 if(m.saving_error)return result('source_error')
 const names=new Map([
  ['unplan','unplan'],['unplansamsung','unplan'],['samsungunplan','unplan'],
  ['claimfee','claim'],['vendor','vendor'],['vendorsupport','vendor'],['supportvendor','vendor'],
  ['rework','rework'],['qcrework','rework'],['reworkqc','rework'],['reworkgiamloss','rework']
 ])
 const category=name=>names.get(String(name).normalize('NFD').toLowerCase().replace(/[^a-z]/g,'').replace(/^saving/,'').replace(/amount$/,''))
 const matches=n=>Math.abs(n-total)<.005
 const amountOK=n=>Number.isFinite(n)&&n>=0
 const sum=p=>Object.values(p).reduce((a,b)=>a+b,0)
 // The closing balance can use matched amounts instead of the gross amounts.
 // Compare complete sets independently, never combine gross and matched rows.
 if(rows.length){
  const candidates=[]
  for(const field of ['matched','amount']){
   if(!rows.every(row=>amountOK(row?.[field])&&(row.currency==null||row.currency==='USD')))continue
   const parts={}
   for(const row of rows){
    const k=category(row.key??row.type??row.source??row.label)??'other'
    parts[k]=(parts[k]??0)+row[field]
   }
   const subtotal=sum(parts)
   summary[field]=subtotal
   candidates.push({field,parts,subtotal})
  }
  for(const {field,parts,subtotal} of candidates){
   if(amountOK(positive)&&positive>0&&matches(subtotal+positive))return result(field+'_positive',{...parts,positive})
   if(matches(subtotal))return result(field,parts)
  }
  return result(candidates.length?'mismatch':'invalid')
 }
 if(amountOK(positive)&&positive>0&&matches(positive))return result('positive',{positive})
 for(const source of [m.saving_breakdown,m.saving?.breakdown,m.saving_by_type,m.saving_details,m.saving,m.dashboard?.savingBreakdown,m]){
  if(!source||typeof source!=='object')continue
  const items=Array.isArray(source)?source.map(r=>[r?.key??r?.type??r?.source??r?.label,r]):Object.entries(source)
  const parts={}
  let valid=true
  for(const [name,item] of items){
   const k=category(name)
   if(!k)continue
   const amount=item?.amount??item
   if(!amountOK(amount)||(item?.currency!=null&&item.currency!=='USD')||(!Array.isArray(source)&&k in parts)){
    valid=false;break
   }
   parts[k]=(parts[k]??0)+amount
  }
  if(valid&&['rework','vendor','unplan'].every(k=>k in parts)&&matches(sum(parts)))return result('breakdown',parts)
 }
 return result('empty')
}
export function pendingPayload(m, start, date) {
 if(m?.currency!=null&&m.currency!=="USD")throw Error("Unexpected loss currency")
 const periodError=message=>Object.assign(Error(message),{pendingPeriod:{from:m?.from_date,to:m?.to_date,period:m?.period}})
 if (m?.period != null && !['closing','custom'].includes(m.period)) throw periodError('Invalid ERP closing period')
 if (m?.from_date !== start)throw periodError('Invalid ERP pending start')
 if (m?.to_date !== date)throw periodError('Invalid ERP pending end')
 if (!Array.isArray(m?.codes))throw Error('Invalid ERP pending codes')
 const totals = Object.fromEntries(['opening','issued','saving','adjust','offset','current'].map(k => [k, ['adjust','offset'].includes(k)&&m[k]==null?0:number(m[k]?.amount)]))
 if (Math.abs(totals.opening + totals.issued - totals.saving - totals.offset + totals.adjust - totals.current) > .05) throw Error('Unbalanced loss')
 const today=Array.isArray(m.series)?m.series.filter(r=>r?.key===date):[]
 const dailyIssued=today.length===1&&Number.isFinite(today[0].issued?.amount)?today[0].issued.amount:null
 const series=Array.isArray(m.series)?m.series.filter(r=>typeof r?.key==='string'&&/^20\d\d-\d\d-\d\d$/.test(r.key)&&r.key>=start&&r.key<=date).map(r=>({date:r.key,issued:Number.isFinite(r.issued?.amount)?r.issued.amount:null,current:Number.isFinite(r.current?.amount)?r.current.amount:null,...(Number.isFinite(r.current?.rear)&&Number.isFinite(r.current?.vl)?{rear:r.current.rear,vl:r.current.vl}:{}),...(Number.isFinite(r.saving?.amount)?{saving:r.saving.amount}:{})})):[]
 if(new Set(series.map(r=>r.date)).size!==series.length)series.length=0
 // ERP _daily() returns daily USD by line; _positive_used() exposes remaining quantity, not remaining USD.
 const lineDaily=Array.isArray(m.daily?.series)?m.daily.series.flatMap(r=>{
  if(typeof r?.key!=='string'||!/^20\d\d-\d\d-\d\d$/.test(r.key)||r.key<start||r.key>date||!r.by_line||typeof r.by_line!=='object')return []
  return Object.entries(r.by_line).map(([line,amount])=>({date:r.key,line:text(line),amount:number(amount)}))
 }):null
 const positiveCodes=Array.isArray(m.positive_rows)?m.positive_rows.filter(r=>r?.state==='Còn dương'&&Number.isFinite(r.left)&&r.left>0).map(r=>({code:text(r.code),name:text(r.name),models:text(r.model),kind:text(r.kind),qty:number(r.left),fileDate:isoDate(r.file_date),value:optional(r.left_amount,v=>{number(v);if(v<0)throw Error('Invalid positive value');return v})})):null
 return {...lossExtras(m.dashboard??{}),start,date,currency:'USD',lineDaily,positiveCodes,currencyConfirmed:m.currency==='USD',totals,...reconcileSaving(m,totals.saving),dailyIssued,series,countedFrom:text(m.counted_from),generatedAt:text(m.generated_at),warning:m.saving_error?'Nguồn saving chưa đầy đủ; cần đối chiếu trên NextERP.':null,
  codes:m.codes.map(r=>({code:text(r.code),name:text(r.name),kind:text(r.kind),models:text(r.models),opening:number(r.opening),issued:number(r.issued),saving:number(r.saving),adjust:number(r.adjust),remaining:number(r.remaining),qty:number(r.remaining_qty),openingQty:optional(r.opening_qty,number),issuedQty:optional(r.issued_qty,number),savingQty:optional(r.saving_qty,number),adjustQty:optional(r.adjust_qty,number),price:optional(r.price,number),unit:optional(r.unit,text),line:typeof r.line==='string'?text(r.line):null,plans:optional(r.plans,a=>a.map(isoDate)),idle:optional(r.idle_days)})),
  trend:(m.trend||[]).map(r=>({from:text(r.from),to:text(r.to),current:r.current==null?null:number(r.current),issued:number(r.issued)}))}
}
export function manpowerPayload(m, date, standard = null, standardUnavailable = false) {
 if (m?.snapshot_date !== date || !Array.isArray(m.rows)) throw Error('Invalid ERP date')
 const rows=m.rows.map(r=>({department:text(r.department),type:text(r.employment_type),shift:text(r.shift),working:count(r.work_qty),off:count(r.off_qty)}))
 const working=rows.reduce((s,r)=>count(s+r.working),0),off=rows.reduce((s,r)=>count(s+r.off),0)
 const active=count(working+off)
 const target=standard?.plan_date===date && standard?.totals?.missing_line_shifts===0 ? number(standard.totals.standard_mp_total) : null
 if(target!==null&&target<0)throw Error('Invalid ERP target')
 return {...staffingExtras(m.dashboard??{},date),date,rows,working,off,active,target,attendance:active?100*working/active:null,warning:standardUnavailable?'Không tải được định biên từ NextERP; không tính thiếu hụt.':target==null?'Chưa đủ định biên theo lịch sản xuất; không tính thiếu hụt.':null}
}

// Proposed staging contract: one aggregate per line, counting defective units.
export function qualityPayload(m,date){
 if(m?.date!==date||!Array.isArray(m.rows))throw Error('Invalid OQC snapshot')
 let inspected=0,defective=0
 const seen=new Set()
 const rows=m.rows.map(r=>{
  const line=text(r.line).trim(),key=line.toLowerCase()
  const n=count(r.inspected),bad=count(r.defective)
  if(!line||seen.has(key)||bad>n)throw Error('Invalid OQC line')
  seen.add(key)
  inspected=count(inspected+n)
  defective=count(defective+bad)
  return {line,previous:optional(r.previous,percent),inspected:n,defective:bad,rate:n?100*bad/n:null}
 })
 return {...qualityExtras(m.dashboard??{},date),date,rows,inspected,defective,rate:inspected?100*defective/inspected:null}
}

// Optional aggregate fields for the original dashboard. Never forward raw ERP documents.
const optional=(v,check=count)=>v==null?null:check(v)
function percent(v){
 if(number(v)<0||v>100)throw Error('Invalid ERP percentage')
 return v
}
function isoDate(v){
 if(!/^20\d\d-\d\d-\d\d$/.test(text(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Invalid ERP date')
 return v
}
function rates(rows){
 return (rows??[]).map(r=>({label:text(r.label),rate:optional(r.rate,percent),previous:optional(r.previous,percent)}))
}
function qualityExtras(d,date){
 const daily=(d.daily??[]).map(r=>({
  date:isoDate(r.date),rate:optional(r.rate,percent),scrap:optional(r.scrap,percent),model:optional(r.model,text)
 }))
 if(daily.some(r=>r.date>date||r.date<date.slice(0,8)+'01'))throw Error('Invalid daily OQC period')
 return {lossGoal:optional(d.lossGoal,percent),goal:optional(d.goal,percent),mtdRate:optional(d.mtdRate,percent),previousRate:optional(d.previousRate,percent),
  priorMtdRate:optional(d.priorMtdRate,percent),lossRate:optional(d.lossRate,percent),
  models:rates(d.models),hours:rates(d.hours),scrapModels:rates(d.scrapModels),daily}
}
function staffingExtras(d,date){
 const tenure=(d.tenure??[]).map(r=>{
  if(!Array.isArray(r.buckets)||r.buckets.length!==5)throw Error('Invalid tenure buckets')
  return {type:text(r.type),buckets:r.buckets.map(count)}
 })
 const hires=(d.hires??[]).map(r=>({type:text(r.type),today:count(r.today),week:count(r.week),month:count(r.month)}))
 const staffing=(d.staffing??[]).map(r=>({date:isoDate(r.date),department:text(r.department),working:count(r.working),target:count(r.target)}))
 if(staffing.some(r=>r.date>date||r.date<date.slice(0,8)+'01'))throw Error('Invalid staffing period')
 return {tenure,hires,staffing,attendanceGoal:optional(d.attendanceGoal,percent)}
}
function lossExtras(d){
 const ea=d.ea==null?null:Object.fromEntries(['opening','issued','reduced','current','forecast','goal'].map(k=>[k,optional(d.ea[k])]))
 if(ea&&[ea.opening,ea.issued,ea.reduced,ea.current].every(Number.isFinite)&&ea.opening+ea.issued-ea.reduced!==ea.current)throw Error('Unbalanced EA')
 return {ea,lossModels:rates(d.lossModels)}
}
