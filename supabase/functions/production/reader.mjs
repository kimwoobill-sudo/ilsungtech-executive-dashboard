import {activeAttendance} from './attendance.mjs'
import {nativeQuality,nativeQualityMonth} from './oqc.mjs'
import {qualityPayload, pendingPayload} from './operations.mjs'

export const oqcDashboard = 'ilsungtech_erp.il_sung_tech_erp.page.oqc_dashboard.oqc_dashboard.get_report'
export const reports = ['quality', 'pending', 'manpower']

export function validDay(date) {
 return /^20\d\d-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
  new Date(date).toISOString().slice(0,10) === date
}

// Only the server selects the RPC. Do not accept URLs or method names from the browser.
export function operationsReader(env, request = fetch) {
 const method = env('ERP_OQC_METHOD') || ''
 const nativeOqc = method === oqcDashboard
 const available = /^ilsungtech_erp(?:\.[a-zA-Z_]\w*)+$/.test(method) ? reports : reports.slice(1)
 const key = env('ERP_KEY'), secret = env('ERP_SECRET')
 async function get(path, params) {
  const post = path === 'ilsungtech_erp.api.workforce_report.get_department_standard_report' || path === 'ilsungtech_erp.api.workforce_report.get_attendance_report' || path === oqcDashboard || path === 'ilsungtech_erp.api.unplan_loss.get_unplan_loss' || path === 'ilsungtech_erp.api.bom_manager.get_materials_info'
  const form = new URLSearchParams(params)
  const url = 'https://next.il-sungtech.com/api/method/' + path + (post ? '' : '?' + form)
  const response = await request(url, {
   method:post?'POST':'GET', body:post?form:undefined, headers:{Authorization:'token '+key+':'+secret,Accept:'application/json'},
   redirect:'error', signal:AbortSignal.timeout(25000)
  })
  if (!response.ok) throw new Error('ERP HTTP '+response.status)
  const result = await response.json()
  if (!result.message || result.exc) throw new Error('Invalid ERP response')
  return result.message
 }
 async function employeeMovement(date){
  const monday=new Date(Date.parse(date));monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7)
  const start=[date.slice(0,8)+'01',monday.toISOString().slice(0,10)].sort()[0]
  const events=new Map()
  const official=value=>/^(ct|chinhthuc|official|permanent|fulltime)$/.test(String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,''))
  for(const field of ['date_of_joining','relieving_date']){
   let offset=0
   for(;;){
    const params=new URLSearchParams({fields:JSON.stringify(['employment_type',field,...(field==='relieving_date'?['status']:[])]),
     filters:JSON.stringify([[field,'between',[start,date]],...(field==='relieving_date'?[['status','=','Left']]:[])]),
     limit_start:String(offset),limit_page_length:'500',order_by:'name asc'})
    const response=await request('https://next.il-sungtech.com/api/resource/Employee?'+params,{
     headers:{Authorization:'token '+key+':'+secret,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(25000)})
    if(!response.ok)throw Error('Employee source unavailable')
    const payload=await response.json()
    if(!Array.isArray(payload.data))throw Error('Invalid Employee response')
    for(const row of payload.data){
     if(!official(row.employment_type))continue
     const d=row[field]
     if(!validDay(d)||d<start||d>date)throw Error('Invalid Employee date')
     const value=events.get(d)||{date:d,joined:0,left:0}
     value[field==='date_of_joining'?'joined':'left']++
     events.set(d,value)
    }
    if(payload.data.length<500)break
    offset+=500
    if(offset>=10000)throw Error('Employee pagination incomplete')
   }
  }
  return {start,end:date,source:'Employee',basis:'official-effective-date',events:[...events.values()].sort((a,b)=>a.date.localeCompare(b.date))}
 }
 async function read(report, date) {
  if (!validDay(date)) throw new Error('Invalid date')
  if (!available.includes(report)) throw new Error('Unavailable report')
  if (!key || !secret) throw new Error('Missing ERP credentials')
  if (report === 'quality' && nativeOqc) {
   const message=await get(method,{period:'day',date,team:'[]',line:'[]',model:'[]',group:'[]',refresh:'0'})
   const quality=nativeQuality(message,date)
   try{
    const monthly=await get(method,{period:'month',date:date.slice(0,8)+'01',team:'[]',line:'[]',model:'[]',group:'[]',refresh:'0'})
    quality.mtdRate=nativeQualityMonth(monthly,date,quality)
    quality.mtdStatus=quality.mtdRate==null?'no_output':'ready'
   }catch(error){
    quality.mtdRate=null
    quality.mtdStatus=error?.message==='OQC snapshots differ'?'snapshots_differ':
     error?.message==='Invalid OQC month'?'invalid_period':
     error?.message==='Invalid OQC month row'?'invalid_row':
     error?.message==='Invalid OQC count'?'invalid_count':'unavailable'
   }
   return quality
  }
  if (report === 'quality') return qualityPayload(await get(method,{date}),date)
  if (report === 'pending') {
   const start = date.slice(0,8)+'01'
   const result = await get('ilsungtech_erp.api.unplan_loss.get_unplan_loss',{period:'custom',date:start,to_date:date,line:'[]',model:'[]',refresh:'1'})
   const pending=pendingPayload(result,start,date)
   const codes=[...new Set((pending.positiveCodes||[]).map(r=>r.code))]
   const prices=new Map()
   let priceFailed=false
   // Same read-only batch endpoint used by BOM Manager's create/update form.
   for(let i=0;i<codes.length;i+=100){
    try{
     const info=await get('ilsungtech_erp.api.bom_manager.get_materials_info',{item_codes:JSON.stringify(codes.slice(i,i+100))})
     for(const code of codes.slice(i,i+100)){
      const row=info?.[code],rate=row?.rate_usd
      if(row?.name===code&&Number.isFinite(rate)&&rate>=0)prices.set(code,rate)
     }
    }catch{priceFailed=true}
   }
   for(const row of pending.positiveCodes||[]){
    const rate=prices.get(row.code)
    row.value=rate!=null&&Number.isFinite(row.qty*rate)?row.qty*rate:null
    row.price=rate??null
   }
   if(priceFailed)pending.warning=[pending.warning,'Chưa tải được đơn giá từ BOM Manager; kiểm tra quyền đọc của tài khoản API.'].filter(Boolean).join(' ')
   return pending
  }
  const [attendance,standard]=await Promise.all([
   get('ilsungtech_erp.api.workforce_report.get_attendance_report',{period:'day',date,to_date:'',department:'',shift:'',employment_type:''}),
   get('ilsungtech_erp.api.workforce_report.get_department_standard_report',{period:'day',date,to_date:''}).catch(()=>null)
  ])
  const result=activeAttendance(attendance,date,standard)
  result.movement=await employeeMovement(date).catch(()=>null)
  return result
 }
 return {available,read}
}
