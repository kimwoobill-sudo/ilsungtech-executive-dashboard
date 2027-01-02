// End on the selected business date. Only borrow dates from the preceding month.
export function trendDays(day){
 const end=new Date(day)
 const year=end.getUTCFullYear(),month=end.getUTCMonth()
 const length=new Date(Date.UTC(year,month+1,0)).getUTCDate()
 const start=Math.max(Date.UTC(year,month-1,1),end.getTime()-(length-1)*86400000)
 const days=[]
 for(let t=start;t<=end.getTime();t+=86400000)days.push(new Date(t).toISOString().slice(0,10))
 return days
}

// A monthly employee response may overlap the prior week. Prefer the newest
// response covering each day, including days with no movement.
export function movementWindow(days,reports){
 const sources=reports.filter(Boolean).sort((a,b)=>b.end.localeCompare(a.end))
 return days.map(date=>{
  const source=sources.find(r=>r.start<=date&&date<=r.end)
  if(!source)return {date,joined:null,left:null}
  const event=source.events.find(r=>r.date===date)
  return {date,joined:event?.joined??0,left:event?.left??0}
 })
}
