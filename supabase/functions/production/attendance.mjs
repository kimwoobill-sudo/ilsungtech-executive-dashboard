// Daily figures from HR's uploaded attendance report.
export function attendancePayload(message,date,standard=null){
 if(message?.period!=='day'||message.date!==date||message.from_date!==date||message.to_date!==date||!Array.isArray(message.current)||!Array.isArray(message.daily))throw Error('Invalid attendance period')
 const count=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid attendance count');return n}
 const text=s=>{if(typeof s!=='string'||s.length>300)throw Error('Invalid attendance label');return s}
 const rows=message.current.map(r=>{
  const active=count(r.total),working=count(r.work)
  if(working>active)throw Error('Invalid attendance totals')
  return {department:text(r.dept),type:text(r.etype),shift:text(r.shift),working,off:active-working}
 })
 const sum=k=>rows.reduce((n,r)=>count(n+r[k]),0)
 const working=sum('working'),off=sum('off'),active=count(working+off)
 const days=message.daily.filter(r=>r.key===date)
 if(days.length!==1||count(days[0].total)!==active||count(days[0].work)!==working)throw Error('Attendance totals disagree')
 let target=null,warning='Không tải được định biên theo bộ phận từ NextERP.'
 if(standard?.from_date===date&&standard?.to_date===date&&Array.isArray(standard.current)&&standard.current.length){
  const shift=s=>{
   const value=s.trim().toLocaleLowerCase('vi')
   return ({'ca ngày':'day','day':'day','ca đêm':'night','night':'night','hc':'hc'})[value]||value
  }
  const key=(d,s)=>JSON.stringify([d.trim().toLocaleLowerCase('vi'),shift(s)])
  const known=new Set(),required=new Set(rows.filter(r=>(r.working+r.off)>0).map(r=>key(r.department,r.shift)))
  let total=0,complete=true
  for(const r of standard.current){
   const id=key(text(r.dept),text(r.shift))
   if(known.has(id)||!Number.isFinite(r.standard)||r.standard<0){complete=false;break}
   known.add(id);total+=r.standard
   if(!Number.isFinite(total)){complete=false;break}
  }
  if(complete&&[...required].every(id=>known.has(id))){target=total;warning=null}
  else warning='Chưa đủ định biên theo bộ phận và ca, không tính thiếu hụt.'
 }
 return {date,rows,working,off,active,target,attendance:active?100*working/active:null,warning,source:'attendance_report'}
}

// Production day runs 08:00–08:00 Vietnam time. HC is included only in day shift.
export function activeAttendance(message,date,standard,now=new Date()){
 const today=new Date(now.getTime()-3600000).toISOString().slice(0,10)
 const hour=new Date(now.getTime()+7*3600000).getUTCHours()
 const scope=date===today&&(hour>=20||hour<8)?'night':'day'
 const normalize=s=>({'ca ngày':'day','day':'day','ca đêm':'night','night':'night','hc':'hc'})[String(s).trim().toLocaleLowerCase('vi')]||'unknown'
 // Validate the unfiltered daily report before selecting rows.
 const all=attendancePayload(message,date,null)
 const byType=new Map()
 for(const r of all.rows)byType.set(r.type,(byType.get(r.type)||0)+r.working+r.off)
 const structure=Array.from(byType,([type,active])=>({type,active}))
 const hasNight=message.current.some(r=>normalize(r.shift)==='night'&&r.total>0)
 const historicalTotal=date<today&&hasNight
 const chosen=r=>historicalTotal||normalize(r.shift)===scope||(scope==='day'&&normalize(r.shift)==='hc')
 if(message.current.some(r=>normalize(r.shift)==='unknown'&&(r.total||r.work)))throw Error('Unknown attendance shift')
 const current=message.current.filter(chosen)
 const work=current.reduce((a,r)=>a+r.work,0),total=current.reduce((a,r)=>a+r.total,0)
 const filtered={...message,current,daily:[{key:date,work,total}]}
 const standards=standard&&{...standard,current:standard.current?.filter(chosen)}
 const result=attendancePayload(filtered,date,standards)
 const label=historicalTotal?'Total · Tất cả ca':scope==='day'?'Ca ngày + HC':'Ca đêm'
 const staffing=[]
 if(result.target!=null){
  const departments=new Set(result.rows.map(r=>r.department))
  for(const department of departments)staffing.push({date,department,
   working:result.rows.filter(r=>r.department===department).reduce((n,r)=>n+r.working,0),
   target:(standards?.current||[]).filter(r=>r.dept===department).reduce((n,r)=>n+r.standard,0)})
 }
 return {...result,allRows:all.rows,staffing,structure,scope,warning:[date<today&&!hasNight?'Chưa có ca C, đang hiển thị ca A + HC.':null,result.warning].filter(Boolean).join(' ')||null,scopeLabel:label}
}
