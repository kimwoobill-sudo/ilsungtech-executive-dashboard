import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const project=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')(
 {'2026-12-01':[100,60,20],'2026-12-02':[110,70,30]},
 (a,b)=>[a],d=>Date.parse(d)/86400000,()=>true)
const week=(day,qty)=>({days:[{day,qty,amount:qty*10}]})
const run=(d,weeks,outputs={'2026-12-01':100,'2026-12-02':0})=>project(d,d,weeks,outputs)[0]

test('keep uploaded wages; missing wages repeat latest prior working day without production scaling',()=>{
 assert.deepEqual(run('2026-12-02',[]).base,[110,70,30])
 assert.deepEqual(run('2026-12-08',[week('2026-12-01',50)]).base,[110,70,30])
 assert.deepEqual(run('2026-12-08',[week('2026-12-01',50)],{}).base,[110,70,30])
})
test('nearest same weekday, earlier week on ties, explicit zero preserved',()=>{
 const weeks=[week('2026-12-15',150),week('2026-12-01',100)]
 assert.equal(run('2026-12-08',weeks).qty,100)
 assert.equal(run('2026-12-22',weeks).qty,150)
 assert.equal(run('2026-12-08',[...weeks,week('2026-12-08',0)]).qty,0)
 assert.equal(run('2026-12-08',[]).qty,null)
})

test('ERP daily actuals override plans; uploaded W52 wins and missing W53 keeps fallback',()=>{
 const dateRange=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>new Date(Date.parse(a)+i*86400000).toISOString().slice(0,10))
 const wages={'2026-12-21':[100,60,20]}
 const make=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')
 const project=make(wages,dateRange,d=>Date.parse(d)/86400000,()=>true)
 const blend=new Function(src.slice(src.indexOf('function forecastRows('),src.indexOf('async function loadLedger('))+';return forecastRows')()
 const actual=new Map([['2026-12-21',{d:'2026-12-21',qty:7,amount:123,actual:true}]])
 const weeks=[week('2026-12-21',99),week('2026-12-22',50)]
 const rows=project('2026-12-21','2026-12-29',weeks,{'2026-12-21':7},actual)
 assert.equal(rows[0].qty,7)
 assert.deepEqual(rows[0].base,[100,60,20])
 assert.equal(rows.find(r=>r.d==='2026-12-22').qty,50)
 assert.equal(rows.find(r=>r.d==='2026-12-29').qty,50)
 const result=blend(rows,{actual})
 assert.equal(result[0].amount,123)
 assert.equal(result[0].actual,true)
 assert.equal(result.find(r=>r.d==='2026-12-22').amount,500)
 assert.equal(result.find(r=>r.d==='2026-12-29').amount,500)
 // A known zero is actual; absence of actuals leaves the uploaded plan in use.
 actual.set('2026-12-22',{d:'2026-12-22',qty:0,amount:0})
 const zero=blend(project('2026-12-22','2026-12-22',weeks,{},actual),{actual})[0]
 assert.equal(zero.qty,0);assert.equal(zero.amount,0)
})

test('reconciled actual revenue is shared by actual and forecast, including today',async()=>{
 const days=['2026-12-01','2026-12-02']
 const monthly={amount:333,qty:3,missing:0,daily:[{date:days[0],amount:111},{date:days[1],amount:222}]}
 const calls=[]
 const api=async(d,force,filter)=>{
  calls.push([d,filter.period])
  return {revenue:filter.period==='month'?monthly:{qty:d===days[0]?1:2,amount:d===days[0]?111:222}}
 }
 const read=new Function('api','dates','sum',src.slice(src.indexOf('async function actualRevenueRows('),src.indexOf('function forecastRows('))+';return actualRevenueRows')(api,()=>days,x=>x.reduce((a,b)=>a+b,0))
 const actual=await read(days[0],days[1],()=>true)
 const forecast=await read(days[0],days[1],()=>true,monthly)
 assert.deepEqual(actual,forecast)
 assert.equal(forecast.rows.at(-1).amount,222)
 assert.equal(forecast.rows.at(-1).available,true)
 assert.equal(calls.filter(([,p])=>p==='month').length,1)
})

test('W52 uses latest entered workday even within the same week regardless of output',()=>{
 const data={'2026-12-18':[90,50,30],'2026-12-19':[100,60,40],'2026-12-20':[0,0,0],'2026-12-21':[1,2,3]}
 const range=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>new Date(Date.parse(a)+i*86400000).toISOString().slice(0,10))
 const project=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')(data,range,d=>Date.parse(d)/86400000,d=>new Date(d).getUTCDay()!==0)
 const weeks=[{days:[{day:'2026-12-22',qty:10},{day:'2026-12-23',qty:1000},{day:'2026-12-24',qty:0},{day:'2026-12-25',qty:20},{day:'2026-12-26',qty:50},{day:'2026-12-27',qty:0}]}]
 const rows=project('2026-12-21','2026-12-27',weeks,{})
 assert.deepEqual(rows[0].base,[1,2,3])
 for(const row of rows.slice(1,6)){assert.equal(row.ref,'2026-12-21');assert.deepEqual(row.base,[1,2,3])}
 assert.deepEqual(rows.at(-1).base,[0,0,0])
 assert.equal(rows.at(-1).ref,null)
 // Uploaded actual zero remains zero; it is never replaced with the reference.
 data['2026-12-23']=[0,0,0]
 assert.deepEqual(project('2026-12-23','2026-12-23',weeks,{})[0].base,[0,0,0])
 const empty=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')({},range,d=>Date.parse(d)/86400000,()=>true)
 assert.equal(empty('2026-12-22','2026-12-22',weeks,{})[0].base,null)
})

const forecast=new Function(src.slice(src.indexOf('function forecastRows('),src.indexOf('async function loadLedger('))+';return forecastRows')()
test('production day uses full plan until strictly exceeded, other days do not double count',()=>{
 const d='2026-12-23',plan={day:d,qty:35000,amount:510000000}
 function run(qty,productionDay=d){
  const actual=new Map([[d,{qty,amount:qty*14000}]])
  return forecast([{d,source:plan,qty}],{productionDay,actual})[0]
 }
 for(const qty of [0,7000,35000]){
  assert.equal(run(qty).qty,35000)
  assert.equal(run(qty).amount,510000000)
 }
 assert.equal(run(35001).amount,35001*14000)
 assert.equal(run(7000,'2026-12-24').amount,98000000)
 assert.equal(run(null).amount,null)
})
test('missing day uses nearest matching weekday including its revenue, explicit zero stays zero',()=>{
 const d='2026-12-30'
 const w=[week('2026-12-23',100),week(d,null)]
 assert.equal(forecast([run(d,w)],{})[0].amount,1000)
 assert.equal(forecast([run(d,[w[0],week(d,0)])],{})[0].amount,0)
})

import {nearestBCD,factoryWeek} from '../supabase/functions/production/forecast.mjs'
const allocate=new Function(src.slice(src.indexOf('function splitEA('),src.indexOf('function priceWarning('))+';return bcdWeek')()
const start='2026-12-21'
const vendor='IL SUNG TECH'
const model='A'
function input(orders=[],qty=207249,st_unit=4,selected=start){
 const detail={rows:[{vendor,model,qty,st_unit,days:{[selected]:[100,0]}},{vendor:'OTHER',model,qty:200000}]}
 return factoryWeek(start,{selected,detail},{rows:orders})
}
const order=(planned_qty,custom_gmes_price,plan_date=start)=>({model,planned_qty,custom_gmes_price,plan_date,produced_qty:0})
const work=d=>new Date(d).getUTCDay()!==0
const projectWeek=raw=>allocate(raw,work,()=>null,()=>3400).days
test('unconfirmed forecast does not override previous confirmed BCD',()=>{
 const weeks=['2026-12-28','2026-12-14',start].map(week_start=>({week_start,source:week_start===start?'forecast':'confirm'}))
 const selected=nearestBCD({weeks},start)
 assert.equal(selected,'2026-12-14')
 const rows=projectWeek(input([],100,4,selected))
 assert.equal(rows[0].day,start)
 assert.equal(rows[0].qty,100)
})
test('W52 synthetic BCD minus full GMES plans, direct order prices, exact remaining EA',()=>{
 const rows=projectWeek(input([order(10000,12000),order(21000,16000),order(32000,15500,'2026-12-22')]))
 assert.deepEqual(rows.map(r=>r.qty),[31000,32000,36062,36063,36062,36062,0])
 assert.equal(rows[0].amount,456000000)
 assert.equal(rows[2].amount,36062*4*3400)
 assert.equal(rows.reduce((n,r)=>n+r.qty,0),207249)
 assert.equal(projectWeek(input([order(100,10000)],80))[1].qty,0)
})
test('missing order price uses BCD ST then admin ST, missing inputs identify model and year',()=>{
 const raw=input([order(10,0)],10,null)
 const missing=allocate(raw,work,()=>null,()=>null).days[0]
 assert.equal(missing.amount,0)
 assert.deepEqual(missing.issues,[{model:'A',year:'2026',qty:10,stMissing:true,rateMissing:true}])
 assert.equal(allocate(raw,work,()=>2.5,()=>3500).days[0].amount,87500)
 assert.equal(projectWeek(input([order(10,0)],10))[0].amount,136000)
})
test('processing rate follows production year across one week',()=>{
 const raw=factoryWeek('2026-12-28',{selected:start,detail:{rows:[{vendor,model,qty:60,st_unit:2}]}},{rows:[]})
 const rows=allocate(raw,work,()=>null,y=>y==='2026'?3000:4000).days
 assert.deepEqual(rows.map(r=>r.amount),[60000,60000,60000,60000,80000,80000,0])
})
test('overbooking one model consumes the remaining factory quota and preserves daily ratios',()=>{
 const raw=input([order(120,10000)],100)
 raw.bcd.push({model:'B',qty:100,st:2,weights:[0,1,3,0,0,0,0]})
 const rows=projectWeek(raw)
 assert.deepEqual(rows.map(r=>r.qty),[120,20,60,0,0,0,0])
 assert.equal(rows[2].amount,60*2*3400)
})
test('no uploaded BCD leaves unplanned working days unknown',()=>{
 const rows=projectWeek(factoryWeek(start,null,{rows:[order(15,13000)]}))
 assert.equal(rows[0].amount,195000)
 assert.equal(rows[1].qty,null)
 assert.equal(rows[1].amount,null)
 assert.equal(rows[6].qty,0)
})
test('partial prices preserve GMES revenue and list only unresolved forecast EA per model',()=>{
 const gaps=new Function(src.slice(src.indexOf('function missingModels('),src.indexOf('function priceWarning('))+';return missingModels')()
 const raw=input([{...order(12,14000),model:'C'},order(5,0),order(3,0),{...order(4,0),model:'B'}],24)
 const source=allocate(raw,work,()=>null,()=>null).days[0]
 assert.equal(source.qty,24)
 assert.equal(source.amount,168000)
 assert.equal(source.missingQty,12)
 assert.deepEqual(gaps([{source},{source,actual:true}]),[
  {model:'A',year:'2026',qty:8,stMissing:false,rateMissing:true},
  {model:'B',year:'2026',qty:4,stMissing:true,rateMissing:true}
 ])
})
test('GMES price reference applies only to planned orders, never to BCD remainder',()=>{
 const prices=new Function(src.slice(src.indexOf('function forecastModel('),src.indexOf('function bcdWeek('))+';return planPrices')()
 const ref=prices([['2026-12-14',10000,1],['2026-12-18',12000,1],['2026-12-18',16000,3],['2026-12-22',18000,1]].map(([day,price,qty])=>({model,day,price,qty})))
 const row=allocate(input([order(100,0)],100),work,()=>null,()=>null,ref).days[0]
 const remain=allocate({...input([],100),bcdRate:3445},work,()=>null,()=>5000,ref).days[0]
 assert.equal(remain.amount,100*4*3445)
 assert.equal(allocate(input([],100),work,()=>null,()=>null,ref).days[0].missingQty,100)
 assert.equal(row.amount,1500000)
 assert.equal(row.missingQty,0)
 assert.equal(ref('B',start),null)
 assert.equal(ref(model,'2027-01-01'),null)
 assert.equal(allocate(input([order(100,17000)],100),work,()=>null,()=>null,ref).days[0].amount,1700000)
})
test('match NextERP spacing without mixing MAIN and SUB prices or remaining quantities',()=>{
 const raw=input([],0)
 raw.bcd=['F731SUB','F731MAIN','F776MAIN','F776SUB','S947'].map(model=>({model,qty:100,st:3,weights:raw.days.map(()=>1)}))
 raw.orders=['F731 Sub','f731 main','F776  MAIN','F776\u00a0Sub','S 947'].map((model,i)=>({model,day:start,qty:10*(i+1),price:10000+i*1000}))
 const rows=allocate({...raw,bcdRate:3445},work,()=>null,()=>null).days
 assert.equal(rows.reduce((n,r)=>n+r.amount,0),1900000+350*3*3445)
 assert.equal(rows.reduce((n,r)=>n+r.missingQty,0),0)
 assert.equal(rows[1].amount,70*3*3445)
})

test('W53 Confirm overrides W52 and December receives only Dec 28–31 from the cross-year week',()=>{
 const monday='2026-12-28'
 const weeks=[start,monday].map(week_start=>({week_start,source:'confirm'}))
 const selected=nearestBCD({weeks},monday)
 assert.equal(selected,monday)
 const dates=['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02']
 const days=Object.fromEntries(dates.map((d,i)=>[d,[10*(i+1),0]]))
 const report={selected,detail:{rows:[{vendor,model,qty:210,days,st_unit:4}]}}
 const raw=factoryWeek(monday,report,{rows:[order(10,13600,monday)]})
 const rows=projectWeek(raw)
 assert.deepEqual(rows.map(r=>r.qty),[10,20,30,40,50,60,0])
 const dec=rows.filter(r=>r.day.startsWith('2026-12'))
 assert.equal(dec.reduce((n,r)=>n+r.amount,0),100*13600)
 assert.equal(rows.reduce((n,r)=>n+r.qty,0),210)
})

test('January uses only confirmed weeks at or before target',()=>{
 const [w53,w1,w2,w3,w4]=['2026-12-28','2027-01-04','2027-01-11','2027-01-18','2027-01-25']
 const weeks=[w1,w53].map(week_start=>({week_start,source:'confirm'}))
 weeks.push({week_start:w2,source:'forecast'})
 const sources=()=>[w53,w1,w2,w3,w4].map(d=>nearestBCD({weeks},d))
 assert.deepEqual(sources(),[w53,w1,w1,w1,w1])
 assert.equal(nearestBCD({weeks},'2026-12-21'),undefined)
 weeks[2].source='confirm'
 assert.deepEqual(sources(),[w53,w1,w2,w2,w2])
 weeks.push({week_start:w4,source:'confirm'})
 assert.deepEqual(sources(),[w53,w1,w2,w2,w4])
})
test('W53 daily BCD preserves the precise month assignment and explicit zero days',()=>{
 const selected='2026-12-28'
 const raw=factoryWeek(selected,{selected,current:{price:3445},detail:{rows:[{vendor,model,qty:178100,st_unit:4,days:{[selected]:[178100,0]}}]}},{rows:[]})
 const rows=allocate(raw,work,()=>null,()=>9999).days
 const total=ds=>ds.reduce((n,r)=>n+r.amount,0)
 assert.equal(total(rows.slice(0,4)),178100*4*3445)
 assert.equal(total(rows.slice(4)),0)
 assert.equal(total(rows),178100*4*3445)
})

test('Production Plan keeps Completed and TECO output on plan date even without planned EA',()=>{
 const rows=['Completed','TECO'].map(status=>({...order(0,10),status,produced_qty:5,prod_revenue:50,shift_date:'2026-12-22'}))
 const {actuals}=input(rows)
 assert.deepEqual(actuals[0],{day:start,qty:10,amount:100,missing:0})
 assert.equal(actuals[1].qty,0)
})
test('cancelled documents excluded and unpriced actual EA preserved',()=>{
 const row={...order(8,null),produced_qty:6,prod_revenue:0}
 assert.deepEqual(input([row,{...row,plan_docstatus:2}]).actuals[0],{day:start,qty:6,amount:0,missing:6})
})
test('missing production fields cannot silently become zero',()=>{
 assert.throws(()=>input([{...order(10,5),produced_qty:undefined}]),/output/)
 assert.throws(()=>input([{...order(10,5),produced_qty:2}]),/revenue/)
})
test('forecast reads only Production Plan actuals within selected dates, including past zeros',()=>{
 const read=new Function(src.slice(src.indexOf('function planActuals('),src.indexOf('async function fetchForecast('))+';return planActuals')()
 const w=input([{...order(6,10),produced_qty:4,prod_revenue:40}])
 assert.deepEqual([...read([w],'2026-12-22','2026-12-23','2026-12-23')],[['2026-12-22',{qty:0,amount:0,missing:0}],['2026-12-23',{qty:0,amount:0,missing:0}]])
 assert.throws(()=>read([{days:w.days}]),/Production Plan/)
})

test('W53 updates the reference only from the date of a new wage entry',()=>{
 const data={'2026-12-26':[11,12,13],'2026-12-28':[21,22,23]}
 const days=['2026-12-28','2026-12-29','2026-12-30','2026-12-31']
 const run=new Function('data','dates','index','working',src.slice(src.indexOf('function projectDays('),src.indexOf('async function loadForecast('))+';return projectDays')(data,()=>days,d=>Date.parse(d)/86400000,()=>true)
 const rows=()=>run(days[0],days.at(-1),[],{})
 for(const r of rows()){
  assert.equal(r.ref,days[0])
  assert.deepEqual(r.base,[21,22,23])
 }
 data[days[2]]=[0,0,0]
 assert.deepEqual(rows().map(r=>r.ref),[days[0],days[0],days[2],days[2]])
 assert.deepEqual(rows().at(-1).base,[0,0,0])
})



test('monthly forecast uses all daily plans and applies carry and scrap once',async()=>{
 const days=['2026-12-30','2026-12-31']
 const raw={bcd:[{qty:999999}],orders:[],days}
 const make=new Function('api','dates','day','today','planPrices','dashboardWeek','projectDays','forecastRows',
 src.slice(src.indexOf('function planActuals('),src.indexOf('async function loadForecast('))+';return fetchForecast')
 const blend=new Function(src.slice(src.indexOf('function forecastRows('),src.indexOf('async function loadLedger('))+';return forecastRows')()
 const project=()=>[
  {d:days[0],source:{qty:913825,amount:14330440037}},
  {d:days[1],source:{qty:37777,amount:606471040}}
 ]
 const api=async(d,f,filter)=>{
  assert.equal(filter.report,'forecast')
  return {forecast:raw}
 }
 const fetch=make(api,()=>days,(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10),'2026-12-31',()=>new Map(),r=>{assert.deepEqual(r.bcd,[]);return r},project,blend)
 const fc=await fetch('2026-12-01','2026-12-31',()=>true,false)
 const rows=blend(project(),fc)
 const total=rows.reduce((s,r)=>s+r.amount,0)
 assert.equal(total,14936911077)
 assert.equal(total+154773000-60000000,15031684077)
 assert.ok(rows.every(r=>!r.actual))
})

test('monthly plan does not substitute produced output for past, current or future plans',()=>{
 const blend=new Function(src.slice(src.indexOf('function forecastRows('),src.indexOf('async function loadLedger('))+';return forecastRows')()
 const days=['2026-12-30','2026-12-31','2027-01-01']
 const actual=new Map(days.map(d=>[d,{qty:2000,amount:99999999}]))
 const rows=blend(days.map(d=>({d,source:{qty:960,amount:17256960}})),{planMonth:true,productionDay:days[1],actual})
 assert.deepEqual(rows.map(r=>r.qty),[960,960,960])
 assert.deepEqual(rows.map(r=>r.amount),[17256960,17256960,17256960])
})

test('month to date uses the same plans through D-1 without forecast wage bases',async()=>{
 const rows=[{d:'2026-12-30',qty:913825,amount:14330440037,source:{missingQty:0}}]
 const requests=[]
 const read=new Function('fetchForecast','projectDays','forecastRows',
 src.slice(src.indexOf('async function planRevenueRows('),src.indexOf('async function loadLedger('))+';return planRevenueRows')(
 async(a,b)=>{requests.push([a,b]);return {weeks:[],outputs:{},actual:new Map()}},
 ()=>rows,x=>x)
 const result=await read('2026-12-01','2026-12-30',()=>true)
 assert.deepEqual(requests,[['2026-12-01','2026-12-30']])
 assert.equal(result.rows[0].amount,14936911077-606471040)
 assert.equal(result.rows[0].amount+154773000-60000000,14425213037)
 assert.equal(result.bases,undefined)
 assert.equal(result.missing,0)
 const loader=src.slice(src.indexOf('async function loadLedger('),src.indexOf('function accountingPeriodCosts('))
 const actualBranch=loader.slice(loader.indexOf(' }else{'))
 assert.match(actualBranch,/planRevenueRows/)
 assert.doesNotMatch(actualBranch,/state.bases=/)
})

test('overview monthly finance shares planned revenue and discards stale replies',async()=>{
 const make=new Function('planRevenueRows','revision','sum',
 src.slice(src.indexOf('async function reportPlanRange('),src.indexOf('async function reportRange('))+';return reportPlanRange')
 const sum=a=>a.reduce((s,x)=>s+x,0)
 const read=make(async()=>({rows:[{d:'2026-12-30',qty:913825,amount:14330440037}],missing:0}),4,sum)
 const r=await read('2026-12-01','2026-12-30',4)
 assert.equal(r.amount+154773000-60000000,14425213037)
 assert.equal(r.daily[0].amount,r.amount)
 assert.equal(await read('2026-12-01','2026-12-30',3),null)
})


test('fractional BCD EA are rounded cumulatively without rejecting forecast uploads',()=>{
 const selected='2027-01-11'
 const rows=[217007.7,10.4,20.4].map((qty,i)=>({vendor,model:model+i,qty,st_unit:4,days:{}}))
 const raw=factoryWeek(selected,{selected,detail:{rows}},{rows:[]})
 assert.equal(raw.bcd.reduce((n,r)=>n+r.qty,0),Math.round(217007.7+10.4+20.4))
 assert.ok(raw.bcd.every(r=>Number.isSafeInteger(r.qty)))
})
test('future BCD is retained while closed days and plan-only reads stay isolated',async()=>{
 const days=['2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05','2027-01-06','2027-01-07']
 const raw={days,bcd:[{qty:100}],orders:[]}
 const make=new Function('api','dates','day','today','planPrices','dashboardWeek','projectDays','forecastRows',
 src.slice(src.indexOf('function planActuals('),src.indexOf('async function loadForecast('))+';return fetchForecast')
 const fetch=make(async()=>({forecast:raw}),()=>days,(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10),'2027-01-02',()=>null,
 r=>({days:r.days.map(day=>({day,qty:r.bcd.length?100:10,amount:r.bcd.length?1000:100}))}),
 ()=>[],()=>[])
 const fc=await fetch(days[0],days.at(-1),()=>true)
 assert.equal(fc.weeks[0].days[0].qty,10)
 assert.equal(fc.weeks[0].days[1].qty,100)
 const plan=await fetch(days[0],days.at(-1),()=>true,false)
 assert.ok(plan.weeks[0].days.every(r=>r.qty===10))
})

test('January fallback scales by calendar before deducting target plans',()=>{
 const selected='2027-01-04',target='2027-01-11'
 const forecast=(off=[],orders=[])=>{
  const raw=factoryWeek(target,{selected,current:{price:3400},detail:{rows:[{vendor,model,qty:232019,st_unit:4}]}},{rows:orders})
  return allocate(raw,d=>work(d)&&!off.includes(d),()=>null,()=>null).days
 }
 const total=rows=>rows.reduce((n,r)=>n+r.qty,0)
 assert.equal(total(forecast()),232019)
 assert.equal(total(forecast([target])),193349)
 assert.equal(total(forecast([selected])),278423)
 const rows=forecast(['2027-01-12'],[order(30000,13600,target)])
 assert.equal(rows[0].qty,30000)
 assert.equal(rows[1].qty,0)
 assert.equal(total(rows),193349)
 assert.equal(rows.reduce((n,r)=>n+r.amount,0),193349*13600)
})
