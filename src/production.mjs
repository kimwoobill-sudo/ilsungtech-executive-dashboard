// A production day runs from 08h to 07h the following calendar day.
export const rank = label => (parseInt(label, 10) + 16) % 24
export function cumulative(hours) {
  const result = new Map()
  let total = 0
  for (const row of [...hours].sort((a,b) => rank(a.label) - rank(b.label))) {
    result.set(row.label, total += row.output)
  }
  return result
}

export function previousPeriod(date) {
  const last = new Date(Date.UTC(+date.slice(0,4), +date.slice(5,7)-1, 0))
  last.setUTCDate(Math.min(+date.slice(-2), last.getUTCDate()))
  return last.toISOString().slice(0,10)
}

export function priorOutput(month, end, cutoff) {
  if (!month?.kpi || month.start !== month.date.slice(0,8)+'01') return null
  const amount = month.kpi.output
  if (!cutoff) return amount
  if (!end || end.date !== month.date) return null
  if (!end.kpi) return amount
  if (end.hours.reduce((n,r)=>n+r.output,0)!==end.kpi.output || amount<end.kpi.output) return null
  const after = end.hours.filter(r=>rank(r.label)>rank(cutoff))
  return amount - after.reduce((n,r)=>n+r.output,0)
}

export const byST = (a,b) => (b.v ?? -1) - (a.v ?? -1)
export const validTarget = n => Number.isFinite(n) && n > 0 && n <= 100

const normalize = name => String(name||'').trim().toLowerCase().replace(/\s+/g,' ').replace(/ auto$/,'')
const block3 = s => /(?:^|[^a-z])block[\s._-]*0?3(?!\d)/i.test(s)
export function groupOutput(rows, models) {
  const lookup = new Map()
  for (const {model,group} of models) {
    const key = normalize(model)
    if (key && group) lookup.set(key,lookup.has(key) && lookup.get(key)!==group ? 'Khác' : group)
  }
  const totals = {Block:0,Smart:0,Tab:0,'Khác':0}
  const unknown = new Set()
  for (const {model,output} of rows) {
    if (!output) continue
    const key = normalize(model)
    let group = block3(key) || block3(lookup.get(key)) ? "Block" : lookup.get(key)
    if (!group) {
      if (/\bsmart(phone)?\b/.test(key)) group = 'Smart'
      else if (/\btab(let)?\b/.test(key)) group = 'Tab'
    }
    if (group==='Smartphone') group='Smart'
    if (group==='Tablet') group='Tab'
    if (!['Block','Smart','Tab'].includes(group)) {
      group='Khác'
      unknown.add(model||'Thiếu model')
    }
    totals[group]+=output
  }
  return {totals,unknown:[...unknown]}
}

export function productionProgress(kpi) {
 const {output,target}=kpi??{}
 if(!Number.isFinite(output)||output<0||!Number.isFinite(target)||target<=0)return null
 return {percent:100*output/target,gap:target-output}
}
