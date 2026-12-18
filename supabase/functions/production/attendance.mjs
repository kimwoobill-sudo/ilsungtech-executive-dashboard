// Daily figures from HR's uploaded attendance report.
export function attendancePayload(message,date){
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
 return {date,rows,working,off,active,target:null,attendance:active?100*working/active:null,warning:'Chưa xác minh định biên theo báo cáo nhân sự.',source:'attendance_report'}
}
