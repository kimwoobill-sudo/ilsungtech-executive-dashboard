// Run only on a trusted server with read-only ERP credentials.
// Output is restricted to known field names and diagnostic codes.
import {operationsReader,reports,validDay} from '../supabase/functions/production/reader.mjs'

function coverage(report, data) {
 const present = v => Array.isArray(v) ? v.length>0 : v!=null
 const missing = []
 const fields = {
  quality:['rows','rate','goal','mtdRate','priorMtdRate','lossRate','lossGoal','models','hours','scrapModels'],
  pending:['codes','trend','lossModels'],
  manpower:['rows','target','attendance','attendanceGoal','staffing','hires','tenure']
 }
 for (const key of fields[report]) if (!present(data[key])) missing.push(key)
 if (report==='quality') {
  if (!data.daily.some(r=>!r.model && r.rate!=null)) missing.push('daily.rate')
  if (!data.daily.some(r=>!r.model && r.scrap!=null)) missing.push('daily.scrap')
 } else if (report==='pending') {
  if (!data.currencyConfirmed) missing.push('currency')
  if (data.warning) missing.push('saving')
  for (const key of ['opening','issued','reduced','current','forecast','goal'])
   if (!present(data.ea?.[key])) missing.push('ea.'+key)
  if (data.codes.some(r=>!r.unit?.trim())) missing.push('codes.unit')
  const ea = data.codes.filter(r=>r.unit==='EA' && r.qty>0)
  if (ea.some(r=>r.plans==null)) missing.push('codes.plans')
  if (ea.some(r=>r.qty>2000 && r.idle==null)) missing.push('codes.idle_days')
 }
 return {status:missing.length?'partial':'ok',missing}
}

export async function check(date,env,request) {
 if (!validDay(date)) return {status:'invalid_date'}
 if (!env('ERP_KEY') || !env('ERP_SECRET')) return {status:'missing_server_credentials'}
 const reader=operationsReader(env,request)
 const results={}
 for (const report of reports) {
  const inspect=report==='quality'&&reader.inspectOqc
  if (!inspect&&!reader.available.includes(report)) {
   results[report]={status:'method_not_configured'}
   continue
  }
  try {
   results[report]=inspect?await inspect(date):coverage(report,await reader.read(report,date))
  } catch (error) {
   const status=/^ERP HTTP [45]\d\d$/.test(error?.message)?'http_'+error.message.slice(-3)
    :error?.name==='TimeoutError'?'timeout':error instanceof TypeError?'transport_or_schema_error':'invalid_report'
   results[report]={status}
  }
 }
 return {status:reports.every(r=>results[r].status==='ok')?'ok':'incomplete',reports:results}
}

if (import.meta.main) {
 const result=await check(process.argv[2],key=>process.env[key])
 console.log(JSON.stringify(result,null,2))
 process.exitCode=result.status==='ok'?0:1
}
