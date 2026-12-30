import {autoPlan,loadStandards} from './auto.mjs'
import {nearestBCD,factoryWeek} from './forecast.mjs'
import {operationsReader,reports,validDay} from './reader.mjs'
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
 if(!validDay(date))return reply(400,{})
 if(!env('ERP_KEY')||!env('ERP_SECRET'))return reply(503,{})
 const reader=operationsReader(env)
 const query=new URL(req.url).searchParams
 const report=query.get('report')||''
 if(report==='auto'){
  const readERP=async(path:string)=>{
   const res=await fetch('https://next.il-sungtech.com/api/'+path,{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(14000)})
   if(!res.ok)throw Error('Plan unavailable')
   return res.json()
  }
  const documentId=query.get('scope')==='document'?'MFG-PP-2026-00602':''
  let end=date
  if(documentId){
   const {data}=await readERP('resource/Production%20Plan/'+documentId+'?fields=%5B%22custom_gmes_plan_date%22%5D')
   if(!validDay(data?.custom_gmes_plan_date||''))throw Error('Missing Plan Date')
   end=data.custom_gmes_plan_date
  }
  const scope=query.get('scope')
  const start=scope==='month'?end.slice(0,8)+'01':scope==='week'?new Date(Date.parse(end)-((new Date(end).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10):end
  const standards=scope==="month"?loadStandards(readERP,start,end).catch(()=>null):null
  const {message}=await readERP('method/ilsungtech_erp.api.production_plan_gmes.list_production_plan_rows?date_from='+start+'&date_to='+end+'&page_size=0')
  return reply(200,{date,auto:{...autoPlan(message,start,end,documentId),standards:await standards}})
 }
 if(report==='line-confirm'){
  const plans=await Promise.all(['Day','Night'].map(async shift=>{
   const body=new URLSearchParams({from_date:date,to_date:date,shift,team:'All',lines:'[]',models:'[]',line_leader:'[]',shift_leader:'[]',scope:'overview'})
   const response=await fetch('https://next.il-sungtech.com/api/method/ilsungtech_erp.il_sung_tech_erp.page.production_dashboard.production_dashboard.get_dashboard',{method:'POST',headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body,redirect:'error',signal:AbortSignal.timeout(20000)})
   if(!response.ok)throw Error('Line Confirm source unavailable')
   const {message}=await response.json(),value=message?.totals?.line_confirm_qty
   if(message?.from_date!==date||message?.to_date!==date||!Number.isFinite(value)||value<0)throw Error('Invalid Line Confirm shift')
   return value
  }))
  const lineConfirm=plans[0]+plans[1]
  if(!Number.isFinite(lineConfirm))return reply(502,{})
  return reply(200,{date,lineConfirm,lineConfirmByShift:{A:plans[0],C:plans[1]}})
 }
 if(reports.includes(report)){
  if(!reader.available.includes(report))return reply(501,{})
  try{return reply(200,{date,[report]:await reader.read(report,date)})}
  catch(error){
   if(report!=='pending')throw error
   const err=error as {message?:string;name?:string;pendingPeriod?:{from?:string;to?:string;period?:string}}
   const codes:Record<string,string>={'Invalid ERP closing period':'PENDING_PERIOD','Invalid ERP pending start':'PENDING_START_DATE','Invalid ERP pending end':'PENDING_END_DATE','Invalid ERP pending codes':'PENDING_CODES','Unexpected loss currency':'PENDING_CURRENCY','Unbalanced loss':'PENDING_BALANCE'}
   const code=codes[err.message||'']||(/^ERP HTTP [45]\d\d$/.test(err.message||'')?'PENDING_HTTP_'+err.message!.slice(-3):err.name==='TimeoutError'||err.name==='AbortError'?'PENDING_TIMEOUT':'PENDING_SCHEMA')
   const window=err.pendingPeriod
   const pendingPeriod=window?{from:validDay(window.from||'')?window.from:null,to:validDay(window.to||'')?window.to:null,period:['day','month','closing','custom'].includes(window.period||'')?window.period:null}:undefined
   console.warn(JSON.stringify({event:'pending_read_failed',date,code}))
   return reply(502,{code,...(pendingPeriod?{pendingPeriod}:{})})
  }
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
  const get=async(path:string,api="vendor_demand_share")=>{
   const response=await fetch('https://next.il-sungtech.com/api/method/ilsungtech_erp.api.'+api+'.'+path,{headers:{Authorization:'token '+env('ERP_KEY')+':'+env('ERP_SECRET'),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(14000)})
   if(!response.ok)throw Error()
   return (await response.json()).message
  }
  const start=new Date(Date.parse(date)-((new Date(date).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10)
  const end=new Date(Date.parse(start)+6*86400000).toISOString().slice(0,10)
  const bcd=(w:string)=>get('get_report?mode=week&week_start='+w)
  const [report,plans]=await Promise.all([bcd(start),get('list_production_plan_rows?date_from='+start+'&date_to='+end+'&page_size=0','production_plan_gmes')])
  if(!Array.isArray(plans?.rows)||plans.rows.length!==Number(plans.total))return reply(502,{})
  const source=nearestBCD(report,start)
  const selected=!source?null:source===start?report:await bcd(source)
  if(source&&(selected?.selected!==source||!Array.isArray(selected.detail?.rows)))return reply(502,{})
  return reply(200,{date,forecast:factoryWeek(start,selected,plans)})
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
 return reply(200,{date,operationsReports:reader.available,revenueAvailable:true,forecastAvailable:true,version:2,shift,team:m.team,start,kpi:last_update?{target:m.kpi.output_target,output,eff_st,lines_running,models_running,last_update}:null,rows:m.line_models.map(({line,model,output}:any)=>({line,model,output})),hours:m.hourly.filter((x:any)=>x.has_data).map(({label,output,eff_st}:any)=>({label,output,eff_st}))})
 }catch{return reply(502,{})}
})
