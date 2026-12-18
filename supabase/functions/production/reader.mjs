import {qualityPayload, pendingPayload, manpowerPayload} from './operations.mjs'

export const reports = ['quality', 'pending', 'manpower']

export function validDay(date) {
 return /^20\d\d-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
  new Date(date).toISOString().slice(0,10) === date
}

// Only the server selects the RPC. Do not accept URLs or method names from the browser.
export function operationsReader(env, request = fetch) {
 const method = env('ERP_OQC_METHOD') || ''
 const available = /^ilsungtech_erp(?:\.[a-zA-Z_]\w*)+$/.test(method) ? reports : reports.slice(1)
 const key = env('ERP_KEY'), secret = env('ERP_SECRET')
 async function get(path, params) {
  const url = 'https://next.il-sungtech.com/api/method/' + path + '?' + new URLSearchParams(params)
  const response = await request(url, {
   method:'GET', headers:{Authorization:'token '+key+':'+secret,Accept:'application/json'},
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
  if (report === 'quality') return qualityPayload(await get(method,{date}),date)
  if (report === 'pending') {
   const start = date.slice(0,8)+'01'
   const result = await get('ilsungtech_erp.api.unplan_loss.get_unplan_loss',{period:'custom',date:start,to_date:date})
   return pendingPayload(result,start,date)
  }
  const [matrix, standard] = await Promise.all([
   get('ilsungtech_erp.api.weekly_manpower_entry.get_manpower_entry_matrix',{snapshot_date:date}),
   get('ilsungtech_erp.api.standard_manpower.get_standard_manpower_view',{plan_date:date}).catch(()=>null)
  ])
  return manpowerPayload(matrix,date,standard,standard===null)
 }
 return {available,read}
}
