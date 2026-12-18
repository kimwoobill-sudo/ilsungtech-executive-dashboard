const number = v => { if (!Number.isFinite(v)) throw Error('Invalid ERP number'); return v }
const count = v => { number(v); if (v < 0 || !Number.isSafeInteger(v)) throw Error('Invalid ERP count'); return v }
const text = v => { if (typeof v !== 'string' || v.length > 300) throw Error('Invalid ERP label'); return v }
export function pendingPayload(m, start, date) {
 if(m?.currency!=null&&m.currency!=="USD")throw Error("Unexpected loss currency")
 if (m?.from_date !== start || m?.to_date !== date || !Array.isArray(m.codes)) throw Error('Invalid ERP period')
 const totals = Object.fromEntries(['opening','issued','saving','adjust','offset','current'].map(k => [k, number(m[k]?.amount)]))
 if (Math.abs(totals.opening + totals.issued - totals.saving - totals.offset + totals.adjust - totals.current) > .05) throw Error('Unbalanced loss')
 return {start,date,currency:'USD',currencyConfirmed:m.currency==='USD',totals,countedFrom:text(m.counted_from),generatedAt:text(m.generated_at),warning:m.saving_error?'Nguồn saving chưa đầy đủ; cần đối chiếu trên NextERP.':null,
  codes:m.codes.map(r=>({code:text(r.code),name:text(r.name),kind:text(r.kind),models:text(r.models),opening:number(r.opening),issued:number(r.issued),saving:number(r.saving),adjust:number(r.adjust),remaining:number(r.remaining),qty:number(r.remaining_qty)})),
  trend:(m.trend||[]).map(r=>({from:text(r.from),to:text(r.to),current:r.current==null?null:number(r.current),issued:number(r.issued)}))}
}
export function manpowerPayload(m, date, standard = null, standardUnavailable = false) {
 if (m?.snapshot_date !== date || !Array.isArray(m.rows)) throw Error('Invalid ERP date')
 const rows=m.rows.map(r=>({department:text(r.department),type:text(r.employment_type),shift:text(r.shift),working:count(r.work_qty),off:count(r.off_qty)}))
 const working=rows.reduce((s,r)=>count(s+r.working),0),off=rows.reduce((s,r)=>count(s+r.off),0)
 const active=count(working+off)
 const target=standard?.plan_date===date && standard?.totals?.missing_line_shifts===0 ? number(standard.totals.standard_mp_total) : null
 if(target!==null&&target<0)throw Error('Invalid ERP target')
 return {date,rows,working,off,active,target,attendance:active?100*working/active:null,warning:standardUnavailable?'Không tải được định biên từ NextERP; không tính thiếu hụt.':target==null?'Chưa đủ định biên theo lịch sản xuất; không tính thiếu hụt.':null}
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
  return {line,inspected:n,defective:bad,rate:n?100*bad/n:null}
 })
 return {date,rows,inspected,defective,rate:inspected?100*defective/inspected:null}
}
