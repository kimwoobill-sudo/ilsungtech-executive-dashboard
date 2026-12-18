import {qualityPayload,pendingPayload,manpowerPayload} from './operations.mjs'
const env=(key:string)=>Deno.env.get(key) || ''
const headers={'Access-Control-Allow-Origin':env('DASHBOARD_ORIGIN'),'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'GET,OPTIONS','Cache-Control':'no-store','Content-Type':'application/json'}
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{headers,status})
Deno.serve(async req=>{
 if(!headers['Access-Control-Allow-Origin'] || req.headers.get('origin')!==headers['Access-Control-Allow-Origin'])return reply(403,{})
 if(req.method==='OPTIONS')return reply(200,{})
 if(req.method!=='GET')return reply(405,{})
 const token=req.headers.get('authorization')||''
 if(!token.startsWith('Bearer '))return reply(401,{})
 try{
 const auth=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{headers:{apikey:env('SUPABASE_ANON_KEY'),Authorization:token},signal:AbortSignal.timeout(8000)})
 if(!auth.ok)return reply(401,{})
 const user=await auth.json()
 const email=user.email?.toLowerCase()
 if(!email||!user.email_confirmed_at||user.app_metadata?.provider!=='google'||!user.identities?.some((x:any)=>x.provider==='google'&&x.identity_data?.email_verified===true&&x.identity_data?.email?.toLowerCase()===email)||!env('APPROVED_EMAILS').toLowerCase().split(',').map(s=>s.trim()).includes(email))return reply(403,{})
 const date=new URL(req.url).searchParams.get('date')||''
 if(!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return reply(400,{})
 if(!env('ERP_KEY')||!env('ERP_SECRET'))return reply(503,{})
 const method=env('ERP_OQC_METHOD')
 const oqcEnabled=/^ilsungtech_erp(?:\.[a-zA-Z_]\w*)+$/.test(method)
 const query=new URL(req.url).searchParams
 if(['quality','pending','manpower'].includes(query.get('report')||'')){
  const get=async(method:string,params:Record<string,string>)=>{
   const response=await fetch('https://next.il-sungtech.com/api/method/'+method+'?'+new URLSearchParams(params),{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(25000)})
   if(!response.ok)throw Error('ERP unavailable')
   const result=await response.json()
   if(!result.message||result.exc)throw Error('Invalid ERP response')
   return result.message
  }
  if(query.get('report')==='quality'){
   if(!oqcEnabled)return reply(501,{})
   return reply(200,{date,quality:qualityPayload(await get(method,{date}),date)})
  }
  if(query.get('report')==='pending'){
   const start=date.slice(0,8)+'01'
   const result=await get('ilsungtech_erp.api.unplan_loss.get_unplan_loss',{period:'custom',date:start,to_date:date})
   return reply(200,{date,pending:pendingPayload(result,start,date)})
  }
  let standardUnavailable=false
  const [matrix,standard]=await Promise.all([
   get('ilsungtech_erp.api.weekly_manpower_entry.get_manpower_entry_matrix',{snapshot_date:date}),
   get('ilsungtech_erp.api.standard_manpower.get_standard_manpower_view',{plan_date:date}).catch(()=>{standardUnavailable=true;return null})
  ])
  return reply(200,{date,manpower:manpowerPayload(matrix,date,standard,standardUnavailable)})
 }
 if(query.get('report')==='revenue'){
  const start=query.get('period')==='month'?date.slice(0,8)+'01':date
  const endpoint='https://next.il-sungtech.com/api/method/ilsungtech_erp.il_sung_tech_erp.page.sales_forecast_dashboard.sales_forecast_dashboard.get_revenue_report'
  const res=await fetch(endpoint+'?period=custom&key='+start+'~'+date,{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(25000)})
  if(!res.ok)return reply(502,{})
  const {message:m}=await res.json()
  const c=m?.cur
  if(c?.from!==start||c?.to!==date||!Number.isFinite(c.revenue)||!Array.isArray(m.models))return reply(502,{})
  return reply(200,{date,revenue:{amount:c.revenue,qty:c.qty,price:c.price,missing:c.no_price_qty,
   models:m.models.filter((x:any)=>x.qty).map((x:any)=>({model:x.model,group:x.group,output:x.revenue/1000000})),
   daily:m.trend.filter((x:any)=>x.from===x.to&&x.from>=start&&x.to<=date&&x.qty).map((x:any)=>({date:x.from,amount:x.revenue}))}})
 }
 if(query.get('report')==='forecast'){
  const get=async(path:string)=>{
   const response=await fetch('https://next.il-sungtech.com/api/method/ilsungtech_erp.api.sales_forecast_board.'+path,{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(14000)})
   if(!response.ok)throw Error()
   return (await response.json()).message
  }
  const {weeks}=await get('get_weeks')
  const matches=weeks.filter((w:any)=>/^\d{4}-\d\d-\d\d$/.test(w.week_start)&&w.week_start<=date&&Date.parse(date)-Date.parse(w.week_start)<7*86400000)
  if(!matches.length)return reply(200,{date,forecast:null})
  if(matches.length!==1)return reply(409,{})
  const week=await get('get_week_data?week_start='+matches[0].week_start)
  if(!week.exists||week.name!==matches[0].name||week.dates.length!==7||!week.dates.includes(date)||![0,1].includes(week.docstatus))return reply(502,{})
  const days=week.dates.map((day:string)=>{
   let qty=0,seen=false
   for(const row of week.rows){
    const cell=row.days[day]
    if(!cell)continue
    if(!Number.isFinite(cell.qty))throw Error()
    qty+=cell.qty;seen=true
   }
   return {day,qty:seen?qty:null}
  })
  const total=days.reduce((a:number,r:any)=>a+(r.qty??0),0)
  if(!Number.isFinite(week.total_demand)||Math.abs(total-week.total_demand)>.01)return reply(502,{})
  return reply(200,{date,forecast:{days,total,draft:week.docstatus===0}})
 }
 const start=query.get('period')==='month'?date.slice(0,8)+'01':date
 const shift=query.get('shift')??'All'
 if(!['All','Day','Night'].includes(shift))return reply(400,{})
 const params=new URLSearchParams({shift,team:shift==='All'?'All':'Auto',plan_date:start,to_date:date})
 for(const field of ['model','line']){
  const value=query.get(field)
  if(value){
   if(value.length>180||value==='All'||value.trim()!==value)return reply(400,{})
   params.set(field,JSON.stringify([value]))
  }
 }
 const res=await fetch('https://next.il-sungtech.com/api/method/ilsungtech_erp.api.production_progress.get_report?'+params,{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!res.ok)return reply(502,{})
 const {message:m}=await res.json()
 if((shift!=='All'&&m?.shift!==shift)||m?.plan_date!==start||(start!==date&&m.to_date!==date)||!Number.isFinite(m.kpi?.output)||!Array.isArray(m.hourly)||!Array.isArray(m.line_models))return reply(502,{})
 const {output,eff_st,lines_running,models_running,last_update}=m.kpi
 return reply(200,{date,operationsReports:oqcEnabled?['quality','pending','manpower']:['pending','manpower'],revenueAvailable:true,forecastAvailable:true,version:2,shift,team:m.team,start,kpi:last_update?{target:m.kpi.output_target,output,eff_st,lines_running,models_running,last_update}:null,rows:m.line_models.map(({line,model,output}:any)=>({line,model,output})),hours:m.hourly.filter((x:any)=>x.has_data).map(({label,output,eff_st}:any)=>({label,output,eff_st}))})
 }catch{return reply(502,{})}
})
