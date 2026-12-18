import {attendancePayload} from './attendance.mjs'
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
  const post = path === 'ilsungtech_erp.api.workforce_report.get_department_standard_report' || path === 'ilsungtech_erp.api.workforce_report.get_attendance_report' || path === oqcDashboard || path === 'ilsungtech_erp.api.unplan_loss.get_unplan_loss'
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
   const result = await get('ilsungtech_erp.api.unplan_loss.get_unplan_loss',{period:'closing',date,line:'[]',model:'[]',refresh:'0'})
   return pendingPayload(result,start,date)
  }
  const [attendance,standard]=await Promise.all([
   get('ilsungtech_erp.api.workforce_report.get_attendance_report',{period:'day',date,to_date:'',department:'',shift:'',employment_type:''}),
   get('ilsungtech_erp.api.workforce_report.get_department_standard_report',{period:'day',date,to_date:''}).catch(()=>null)
  ])
  return attendancePayload(attendance,date,standard)
 }
 return {available,read}
}
