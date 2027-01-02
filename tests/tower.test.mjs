import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../src/tower.js',import.meta.url),'utf8')
const day=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const first=d=>d.slice(0,8)+'01'
const last=d=>day(first(day(first(d),31)),-1)
const {bounds,groups}=new Function('day','first','last','today','start','end',
 source.slice(source.indexOf('function bounds('),source.indexOf('function mount('))+';return {bounds,groups}'
)(day,first,last,'2026-12-20','2026-11-28','2026-12-02')
test('overview week starts Monday and quarters stop at the production date',()=>{
 assert.deepEqual(bounds('2026-12-20',1),['2026-12-14','2026-12-20'])
 assert.deepEqual(bounds('2026-05-12',5),['2026-04-01','2026-06-30'])
 assert.deepEqual(bounds('2026-12-20',5),['2026-10-01','2026-12-20'])
 assert.deepEqual(bounds('2026-12-20',3),['2026-01-01','2026-12-20'])
 assert.deepEqual(bounds('2024-02-18',2),['2024-02-01','2024-02-18'])
 assert.deepEqual(bounds('2026-12-19',2),['2026-12-01','2026-12-19'])
 assert.deepEqual(bounds('2026-11-19',2),['2026-11-01','2026-11-19'])
 assert.deepEqual(bounds('2026-12-01',2),['2026-12-01','2026-12-01'])
 assert.deepEqual(bounds('2026-12-20',4),['2026-11-28','2026-12-02'])
})
test('month boundaries retain every selected day exactly once',()=>{
 const ds=['2025-12-31','2026-01-01','2026-01-02']
 assert.deepEqual(groups(ds,d=>d.slice(0,7)),[[ds[0]],ds.slice(1)])
})
test('install icons match the manifest and launch within the GitHub Pages folder',()=>{
 const url=new URL('../docs/manifest.webmanifest',import.meta.url)
 const manifest=JSON.parse(readFileSync(url))
 assert.equal(manifest.display,'standalone')
 assert.equal(new URL(manifest.start_url,url).href,new URL('./#overview',url).href)
 for(const icon of manifest.icons){
  const png=readFileSync(new URL(icon.src,url))
  assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20))
 }
})
const {staffing,stValues,mean,oqcRate,lossNumber}=new Function('sum','finite','ratio',
 source.slice(source.indexOf(' const lossNumber='),source.indexOf(' function mount('))+';return {staffing,stValues,mean,oqcRate,lossNumber}'
)(xs=>xs.reduce((a,x)=>a+x,0),Number.isFinite,(n,d)=>d?100*n/d:null)
test('headcount prefers full-day structure and counts all remaining contracts as long-term temporary',()=>{
 const rows=[{type:'CT',working:10,off:2}]
 assert.deepEqual(staffing({rows}),[12,0,0,0])
 const structure=['Chính thức','TVĐH','Thời vụ ngắn hạn','Hướng nghiệp (sinh viên)','TV'].map((type,i)=>({type,active:i+1}))
 assert.deepEqual(staffing({rows,structure}),[1,7,3,4])
})
test('ST follows team rotation and uses independent All efficiency',()=>{
 const shifts=[{team:'C',eff_st:53},{team:'Ca A',eff_st:62}]
 assert.deepEqual(stValues(shifts,{eff_st:60}),[62,53,60])
 assert.deepEqual(stValues([{team:'Auto',eff_st:55}],null),[null,null,undefined])
 assert.equal(mean([60,0,null]),30)
})
test('OQC uses aggregate counts and rejects incomplete buckets',()=>{
 assert.equal(oqcRate([{ng:1,output:10},{ng:1,output:90}]),2)
 assert.equal(oqcRate([{ng:1,output:10},null]),null)
})

test('loss labels round signed amounts without negative zero',()=>{
 assert.deepEqual([15.49,15.5,-15.5,-.1,0].map(lossNumber),['15','16','-16','0','0'])
})

const lossSteps=new Function(source.slice(source.indexOf(' function lossSteps('),source.indexOf(' const staffLabels='))+';return lossSteps')()
test('waterfall splits saving once and includes only nonzero optional changes',()=>{
 const loss={opening:800,issued:400,saving:300,adjust:0,current:900}
 const split={rework:120,vendor:100,unplan:80}
 const chart=lossSteps(loss,split)
 assert.deepEqual(chart.labels,['Đầu kỳ','Phát sinh','QC Rework','Vendor Support','Unplan Samsung','Cuối kỳ'])
 assert.deepEqual(chart.values,[[0,800],[800,1200],[1200,1080],[1080,980],[980,900],[0,900]])
 const changed=lossSteps({...loss,adjust:-3,offset:2,current:895},split)
 assert.deepEqual(changed.values.slice(-3),[[900,898],[898,895],[0,895]])
 assert.deepEqual(lossSteps(loss,{...split,unplan:79}).labels,['Đầu kỳ','Phát sinh','Saving','Cuối kỳ'])
})

test('waterfall omits unreported categories and preserves the closing balance',()=>{
 const result=lossSteps({opening:10,issued:3,saving:5,current:8},{claim:3.25,positive:1.75})
 assert.deepEqual(result.labels,['Đầu kỳ','Phát sinh','Claim Fee','Dùng tồn dương','Cuối kỳ'])
 assert.deepEqual(result.values.slice(-2),[[9.75,8],[0,8]])
})

test('Day and Week include meals after 20 and actual TV after 25 without carrying prior days',()=>{
 const exec=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
 const block=(a,b)=>exec.slice(exec.indexOf('function '+a+'('),exec.indexOf('function '+b+'('))
 const dates=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>day(a,i))
 const data={'2026-12':[27,0,0,0,0,0,2500,0,0,260],week:[0]}
 for(const d of dates('2026-11-21','2026-12-31'))data[d]=[10,20,30]
 data['2026-12-26'][2]=70
 const {daily,week}=new Function('day','dates','first','last','data',`
 const snapshot=null,wk=()=>'week',short=d=>d,sum=xs=>xs.reduce((a,b)=>a+b,0)
 ${block('extraPay','manualPay')}
 ${block('monthlyCosts','calendarForm')}
 ${block('costsFor','unitLabor')}
 ${block('combineCosts','weekly')}
 return {daily:dailyCosts,week:workDateCosts}`)(day,dates,first,last,data)
 for(const n of ['01','19','21','25','26','31']){
  const r=daily('2026-12-'+n)
  assert.equal(r.cost[3],100)
  assert.equal(r.salary[2],n==='26'?80:40)
  assert.equal(r.total,n==='26'?210:170)
  assert.equal(r.missing,0)
 }
 assert.equal(daily('2026-12-20').cost[3],0) // Sunday
 const full=week('2026-12-21','2026-12-27')
 assert.equal(full.total,6*170+40+60)
 assert.equal(full.cost[3],600)
 assert.equal(full.salary[2],6*40+40+30)
 assert.equal(week('2026-11-30','2026-12-02').total,400)
 data['2026-12'][6]=''
 data['meal2026-12-19']=[119]
 assert.equal(daily('2026-12-21').cost[3],119)
 assert.equal(daily('2026-12-21').estimatedMeal,'2026-12-19')
 assert.equal(daily('2026-12-21').missing,0)
 data['meal2026-12-21']=[123]
 assert.equal(daily('2026-12-21').cost[3],123)
 assert.deepEqual(week('2026-12-21','2026-12-22').mealSources,['2026-12-19'])
 data['2026-12'][6]=29220000*25
 data['2026-12'][9]=0
 data['2026-12-21']=[483120000,0,0]
 const row=week('2026-12-21','2026-12-21')
 assert.equal(row.total,512340000)
 assert.equal(493650000-row.total,-18690000)
 assert.equal(week('2026-12-21','2026-12-22').total,row.total+daily('2026-12-22').total)
})

test('25/12 keeps cost breakdown and provisional margin with partially priced GMES revenue',async()=>{
 const d='2026-12-25',days=[d],notes=[]
 const ctx={periodIndex:0,days,months:[days],buckets:[days],reports:[],demo:false,valid:()=>true,id:1,
  reportRange:async()=>({amount:617700000,missing:12,daily:[{date:d,amount:617700000}]}),
  viewCosts:()=>({total:575970000,cost:[400000000,100000000,45970000,30000000]}),
  sum:xs=>xs.reduce((a,b)=>a+b,0),finite:Number.isFinite,ratio:(p,v)=>100*p/v,
  revenueFor:(a,b,v)=>({total:v}),warn:()=>{},red:'red',number:String,
  root:{querySelectorAll:()=>[],querySelector:()=>({append:x=>notes.push(x)})}}
 const run=new Function(...Object.keys(ctx),source.slice(source.indexOf('async function finance()'),source.indexOf('  const monthlyPoints='))+
 source.slice(source.indexOf('async function spec(i)'),source.indexOf('    if(!rows.length)return {note:'))+'}};return Promise.all([financial,spec(7)])')
 const [result,chart]=await run(...Object.values(ctx))
 assert.equal(result.total.p,41730000)
 assert.equal(result.rows[0].m.toFixed(2),'6.76')
 assert.deepEqual(chart.amounts,[445970000,30000000,100000000,41730000])
 assert.match(notes.join(''),/12 EA thiếu giá/)
 assert.match(chart.note,/Tạm tính/)
})

test('month closes at D-1 while Day, Week, past dates and full forecast retain their end dates',()=>{
 const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
 const range=new Function('day','last','today','month','simMode',src.slice(src.indexOf('function ledgerRange('),src.indexOf('async function actualRevenueRows('))+';return ledgerRange()')
 const overview=new Function('day','first','last','today','start','end',source.slice(source.indexOf('function bounds('),source.indexOf('function groups('))+';return bounds')
 for(const d of ['2026-12-27','2026-12-31','2026-12-02','2027-01-01','2024-03-01']){
  const period=overview(day,first,last,d)
  assert.deepEqual(period(d,2),[first(d),day(d,-1)])
  assert.equal(period(d,0)[1],d)
  assert.equal(period(d,1)[1],d)
  assert.equal(range(day,last,d,d.slice(0,7),'actual').b,day(d,-1))
  assert.equal(range(day,last,d,d.slice(0,7),'forecast').b,last(d))
  const past=day(first(d),-1)
  assert.equal(range(day,last,d,past.slice(0,7),'actual').b,past)
  assert.equal(period(past,2)[1],past)
 }
})

test('month selection uses plan revenue while day selection keeps GMES',async()=>{
 for(const periodIndex of [0,2]){
  const days=['2026-12-30']
  const calls=[]
  const ctx={groups:ds=>[ds],a:days[0],b:days[0],prebuildHTML:()=>'',readPrebuild:async()=>({empty:true}),periodIndex,days,months:[days],buckets:[days],reports:[],demo:false,valid:()=>true,id:1,
   reportRange:async()=>{calls.push('gmes');return {amount:200,daily:[{date:days[0],amount:200}],missing:0}},
   reportPlanRange:async()=>{calls.push('plan');return {amount:100,daily:[{date:days[0],amount:100}],missing:0}},
   viewCosts:()=>({total:50,cost:[10,20,10,10]}),sum:xs=>xs.reduce((a,b)=>a+b,0),
   finite:Number.isFinite,ratio:(p,v)=>100*p/v,revenueFor:(a,b,v)=>({total:v}),
   warn:()=>{},red:'red',number:String,money:String,root:{querySelectorAll:()=>[],querySelector:()=>({append:()=>{}})}}
  const body=source.slice(source.indexOf('async function finance()'),source.indexOf('  const monthlyPoints='))
  const run=new Function(...Object.keys(ctx),body+';return financial')
  const result=await run(...Object.values(ctx))
  assert.ok(calls.every(x=>x===(periodIndex===2?'plan':'gmes')))
  assert.equal(result.total.c,50)
  assert.equal(result.total.p,periodIndex===2?50:150)
 }
})


test('monthly chart keeps five recent ISO weeks and advances without future weeks',()=>{
 const dates=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>new Date(Date.parse(a)+i*86400000).toISOString().slice(0,10))
 const day=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
 const read=new Function('day','dates',source.slice(source.indexOf(' function recentWeeks('),source.indexOf(' function groups('))+';return recentWeeks')(day,dates)
 const early=read('2027-01-01')
 assert.equal(early.length,5)
 assert.equal(early[0][0],'2026-11-30')
 assert.equal(early.at(-1)[0],'2026-12-28')
 assert.equal(early.at(-1).at(-1),'2027-01-01')
 const later=read('2027-01-15')
 assert.equal(later[0][0],'2026-12-14')
 assert.equal(later.at(-1)[0],'2027-01-11')
 assert.ok(later.flat().every(d=>d<='2027-01-15'))
})

test('OQC compares five historical weeks to the selected admin month across New Year',()=>{
 const make=new Function('when','window','buckets',`
  const demo=false,periodIndex=2,orange='#df7928'
  ${source.slice(source.indexOf('  const series=(name'),source.indexOf('  async function spec(i)'))}
  ${source.slice(source.indexOf('    const oqcSeries='),source.indexOf('    const needed=new Set(buckets.flat()'))}
  return oqcSeries([8,7,7,4,6])
 `)
 const config={oqcTarget:d=>d.startsWith('2027-01')?3:4.5}
 const weeks=['2026-12-06','2026-12-13','2026-12-20','2026-12-27','2027-01-01'].map(d=>[d])
 for(const [date,goal] of [['2027-01-02',3],['2026-12-31',4.5]]){
  const [actual,target]=make(date,config,weeks)
  assert.deepEqual(actual.values,[8,7,7,4,6])
  assert.deepEqual(target.values,Array(5).fill(goal))
 }
})
