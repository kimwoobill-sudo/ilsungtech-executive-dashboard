// A production day runs from 08h to 07h the following calendar day.
export const rank = label => (parseInt(label, 10) + 16) % 24
// ERP keys are interval starts. Only cumulative display labels use interval ends.
export const hourEnd=label=>String((parseInt(label,10)+1)%24).padStart(2,'0')+'h'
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

// Minutes from the production-day boundary (08:00), with exclusive end times.
export function workingMinutes(periods) {
  const minutes = Array(24).fill(0)
  let previousEnd = 0
  for (const [start,end] of periods) {
    if (!Number.isInteger(start) || !Number.isInteger(end) ||
        start < previousEnd || end <= start || end > 1440) throw Error('Invalid working period')
    for (let h=0;h<24;h++) {
      minutes[h] += Math.max(0,Math.min(end,60*(h+1))-Math.max(start,60*h))
    }
    previousEnd = end
  }
  return minutes
}

export function hourlyGoals(total,labels,shift,minutes) {
  if (minutes?.length!==24) return []
  const elapsed=[0]
  for(const n of minutes){
    if(!Number.isInteger(n)||n<0||n>60)return []
    elapsed.push(elapsed.at(-1)+n)
  }
  if(!elapsed[24])return []
  if(total&&typeof total==='object'){
    const {A,C}=total,dayMinutes=elapsed[12],nightMinutes=elapsed[24]-dayMinutes
    if(![A,C].every(n=>Number.isFinite(n)&&n>=0)||A>0&&!dayMinutes||C>0&&!nightMinutes)return []
    const target=i=>Math.round(dayMinutes?A*Math.min(elapsed[i],dayMinutes)/dayMinutes:0)+
      Math.round(nightMinutes?C*Math.max(0,elapsed[i]-dayMinutes)/nightMinutes:0)
    const baseline=shift==='C'?A:0
    return labels.map(label=>target(rank(label)+1)-baseline)
  }
  if (!(total>0) || !Number.isFinite(total)) return []
  // Legacy callers with a day total retain their allocation. The hourly UI requires per-shift plans.
  const target=i=>Math.round(total*elapsed[i]/elapsed[24])
  const baseline=shift==='C'?target(12):0
  return labels.map(label=>target(rank(label)+1)-baseline)
}

export function shiftMinutes(day,night){
  const periods=[]
  for(const [offset,source] of [[0,day],[720,night]]){
    if(source.trim()==='0')continue
    const minute=time=>{
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Invalid time')
      return (Number(time.slice(0,2))*60+Number(time.slice(3))+960)%1440
    }
    for(const interval of source.split(',')){
      const pair=interval.split(/[-–]/).map(t=>minute(t.trim()))
      if(pair.length!==2)throw Error('Invalid range')
      if(pair[1]===0&&offset===720)pair[1]=1440
      if(pair[0]<offset||pair[1]>offset+720)throw Error('Outside shift')
      periods.push(pair)
    }
  }
  if(!periods.length)throw Error('No work')
  return workingMinutes(periods)
}

// Fixed working windows for the production day, excluding both breaks and meals.
export const scheduledMinutes=Object.freeze(shiftMinutes(
  '08:00-10:00,10:10-12:00,13:00-15:00,15:10-18:00,18:30-20:00',
  '20:00-22:00,22:10-00:00,01:00-03:00,03:10-06:00,06:30-08:00'
))


// The existing API names Day as A and Night as C. Resolve physical crews by date.
export function lineConfirmTeams(shifts,dayTeam){
 if(!['A','C'].includes(dayTeam)||![shifts?.A,shifts?.C].every(n=>Number.isFinite(n)&&n>=0))throw Error('Invalid shift plans')
 const nightTeam=dayTeam==='A'?'C':'A'
 return {[dayTeam]:shifts.A,[nightTeam]:shifts.C}
}
