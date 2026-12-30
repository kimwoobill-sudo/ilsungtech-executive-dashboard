import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const day=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const dates=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>day(a,i))
test('simulation assigns TV to 26–25 and meals to 21–20 without changing calendar revenue',()=>{
 const data={},a='2026-12-01',b='2026-12-31'
 for(const d of dates('2026-11-21',b)){data[d]=[10,20,30];data['meal'+d]=[4]}
 const wk=d=>{const t=day(d,4-(new Date(d).getUTCDay()||7));return t.slice(0,4)+'-W'+String(Math.ceil(((Date.parse(t)-Date.parse(t.slice(0,4)+'-01-01'))/86400000+1)/7)).padStart(2,'0')}
 const dependencies={first:d=>d.slice(0,8)+'01',last:d=>day(d.slice(0,8)+'01',new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0)).getUTCDate()-1),month:'2026-12',ledgerRange:()=>({a,b,forecast:false}),day,dates,monthlyCosts:()=>[31,0,0,0,0,0,'',0,0,0],
 working:()=>true,costsFor:()=>({cost:[60,5,2,4],salary:[10,20,30,0,0],gaps:[],total:71}),
 ledger:{rows:dates(a,b).map(d=>({d,amount:100,qty:1})),missing:0},data,distributed:()=>0,short:d=>d,
 sum:xs=>xs.reduce((a,b)=>a+b,0),wk}
 const fn=new Function(...Object.keys(dependencies),src.slice(src.indexOf('function accountingPeriodCosts('),src.indexOf('function weeklyTV('))+';return weekly()')
 const result=fn(...Object.values(dependencies))
 const forecast=()=>fn(...Object.values({...dependencies,ledgerRange:()=>({a,b,forecast:true})}))
 delete data['meal2026-12-02']
 const incomplete=forecast()
 assert.ok(incomplete.partial)
 assert.deepEqual(incomplete.costGaps,['Suất ăn 2026-12-02'])
 assert.equal(incomplete.all[20],3100-incomplete.all[18])
 assert.equal(incomplete.all[21],incomplete.all[20]/3100*100)
 data['meal2026-12-02']=[4]
 assert.deepEqual(forecast().costGaps,[])
 const foreign=fn(...Object.values({...dependencies,ledgerRange:()=>({a,b,forecast:true}),costsFor:()=>({...dependencies.costsFor(),gaps:["Lương nước ngoài 2026-12"]})}))
 assert.deepEqual(foreign.costGaps,["Lương nước ngoài 2026-12"])
 dependencies.ledger.missing=12
 const provisional=fn(...Object.values(dependencies))
 assert.ok(provisional.partial)
 assert.equal(provisional.all[20],3100-result.all[18])
 assert.equal(provisional.all[21],provisional.all[20]/3100*100)
 assert.equal(provisional.all[24],provisional.all[20]/31)
 assert.deepEqual(provisional.weeks.map(w=>w.v[20]),result.weeks.map(w=>w.v[20]))
 const unpriced=fn(...Object.values({...dependencies,ledger:{missing:31,rows:dependencies.ledger.rows.map(r=>({...r,amount:0}))}}))
 assert.equal(unpriced.all[20],null)
 assert.equal(unpriced.all[21],null)
 dependencies.ledger.missing=0
 assert.equal(result.all[10],900)
 assert.equal(result.all[14],120)
 assert.equal(result.all[8],310)
 assert.equal(result.all[7],3100)
 const w48=result.weeks.find(r=>r.w==='2026-W48')
 assert.equal(w48.v[10],120)
 assert.equal(w48.v[14],28)
 const w52=result.weeks.find(r=>r.w==='2026-W52')
 assert.equal(w52.v[10],150)
 assert.equal(w52.v[14],0)
 dependencies.monthlyCosts=()=>[31,0,0,0,0,0,'',0,0,300]
 dependencies.distributed=(n,d,days)=>{const i=days.indexOf(d);return i<0?0:Math.round(n*(i+1)/days.length)-Math.round(n*i/days.length)}
 dependencies.ledger.bases=new Map(dates(a,b).map(d=>[d,[10,20,999]]))
 const withExtra=fn(...Object.values(dependencies))
 assert.equal(withExtra.all[10],1200)
 assert.equal(withExtra.weeks.reduce((n,w)=>n+w.extras[2],0),300)
 assert.equal(withExtra.weeks.find(r=>r.w==='2026-W48').v[10],160)
 assert.equal(withExtra.weeks.find(r=>r.w==='2026-W52').v[10],200)
 const overview=new Function(...Object.keys(dependencies),src.slice(src.indexOf('function accountingPeriodCosts('),src.indexOf('function weekly(){'))+';return accountingCosts("2026-12-01","2026-12-31",ledger.bases)')
 assert.equal(overview(...Object.values(dependencies)).total,withExtra.all[18])
 dependencies.ledgerRange=()=>({a,b:'2026-12-21',forecast:false})
 const partial=fn(...Object.values(dependencies))
 const partialOverview=new Function(...Object.keys(dependencies),src.slice(src.indexOf('function accountingPeriodCosts('),src.indexOf('function weekly(){'))+';return accountingCosts("2026-12-01","2026-12-21",ledger.bases)')
 const overviewCosts=partialOverview(...Object.values(dependencies))
 assert.equal(overviewCosts.total,partial.all[18])
 assert.equal(overviewCosts.salary[2],partial.all[10])
 assert.equal(overviewCosts.cost[3],partial.all[14])
 for(const i of [7,8,9,10,13,14,15,16,18,20])assert.equal(result.weeks.reduce((n,r)=>n+r.v[i],0),result.all[i])
})

test('W53 belongs entirely to December and January TV carries forward across December gaps only in forecast',()=>{
 const data={'2026-12-25':[1,2,30],'2026-12-29':[1,2,40],'2026-12':[27,100,0,0,50,60,70],'2027-01':[26,100,0,0,50,60,70]}
 for(const w of ['01','02','03','04'])data['2027-W'+w]=[101]
 const block=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('))
 const run=new Function('data','dates','day',`
 const sum=xs=>xs.reduce((a,b)=>a+b,0),short=d=>d,paid=(d,v)=>v,snapshot=null
 const last=d=>day(d.slice(0,8)+'01',new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0)).getUTCDate()-1)
 const wk=${src.split(',wk=')[1].split(',config=')[0]}
 ${block('monthlyCosts','calendarForm')}
 ${block('costsFor','dailyCosts')}
 ${block('accountingPeriodCosts','accountingCosts')}
 return accountingPeriodCosts`)(data,dates,day)
 const jan=bases=>run('2027-01-01','2027-01-31','2026-12-21','2027-01-31',bases)
 const bases=new Map(dates('2027-01-01','2027-01-31').map(d=>[d,new Date(d).getUTCDay()?[1,2,40]:[0,0,0]]))
 const result=jan(bases)
 assert.deepEqual(result.gaps,[])
 assert.equal(result.salary[3],404)
 assert.equal(result.salary[2],30*2+40*3+40*21)
 assert.equal(result.salary[4],50)
 assert.equal(result.cost[1],100)
 assert.equal(result.cost[2],60)
 assert.ok(jan(null).gaps.includes('Lương TV 2026-12-31'))
 data['2026-W53']=[12345]
 assert.equal(jan(bases).salary[3],404)
 assert.equal(run('2026-12-01','2026-12-31','2026-12-28','2026-12-31').salary[3],12345)
 delete data['2027-W02']
 assert.deepEqual(jan(bases).gaps,['Viettech 2027-W02'])
})

test('paid holiday counts CT once and never supplies a forecast reference',()=>{
 const data={'2026-12-31':[191,45,126],'calendar2027-01':[2,4],'holiday2027-01-01':[100],'2027-01':[2,0,0,0,0,0,0,20,10,0]}
 const block=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('))
 const run=new Function('data','dates','day',`
 const sum=xs=>xs.reduce((a,b)=>a+b,0),short=d=>d,snapshot=null,wk=()=>'',last=()=>'2027-01-31'
 ${block('extraPay','manualPay')}
 ${block('monthlyCosts','calendarForm')}
 ${block('costsFor','dailyCosts')}
 ${block('projectDays','splitEA')}
 const rows=projectDays('2027-01-01','2027-01-02',[],[])
 const bases=new Map(rows.map(r=>[r.d,r.base]))
 return {rows,holiday:costsFor(rows[0].d,rows[0].d,bases,true),next:costsFor(rows[1].d,rows[1].d,bases,true)}`)
 const {rows,holiday,next}=run(data,dates,day)
 assert.equal(rows[1].ref,'2026-12-31')
 assert.deepEqual(holiday.salary,[100,0,0,0,0])
 assert.deepEqual(next.salary.slice(0,3),[201,50,126])
 assert.deepEqual(next.extras,[10,5])
 data['2027-01-01']=[105,0,0]
 assert.equal(run(data,dates,day).holiday.total,105)
 assert.equal(run(data,dates,day).rows[1].ref,'2026-12-31')
})

test('January wage audit reconciles every weekly group and identifies W53 references',()=>{
 const a='2027-01-01',b='2027-01-31'
 const data={'2026-12-26':[0,0,171617772.73],'2026-12-28':[0,46304500,134081818.18],'2026-12-29':[191453984.4,45077500,126160454.55],'calendar2027-01':dates('2027-01-02',b).filter(d=>new Date(d).getUTCDay()).map(d=>+d.slice(-2)),'holiday2027-01-01':[150000000],'2027-01':[25,0,0,0,0,0,0,26000000,184800000,112000000]}
 const block=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('))
 const run=new Function('data','dates','day','a','b',`
 const sum=xs=>xs.reduce((a,b)=>a+b,0),short=d=>d,snapshot=null,last=()=>b,month='2027-01'
 const wk=${src.split(',wk=')[1].split(',config=')[0]}
 ${block('extraPay','manualPay')}
 ${block('monthlyCosts','calendarForm')}
 ${block('costsFor','dailyCosts')}
 ${block('projectDays','splitEA')}
 ${block('accountingPeriodCosts','weeklyTV')}
 ${block('wageAudit','forecastAudit')}
 const rows=projectDays(a,b,[],[]).map(r=>({...r,amount:0,qty:0}))
 const ledgerRange=()=>({a,b,forecast:true}),ledger={rows,bases:new Map(rows.map(r=>[r.d,r.base]))}
 const result=weekly()
 return {...result,html:wageAudit(result.wageRows)}`)
 const {wageRows,all,weeks,html}=run(data,dates,day,a,b)
 assert.equal(wageRows.length,37)
 const at=d=>wageRows.find(r=>r.d===d)
 assert.deepEqual(at('2026-12-26').amounts,[null,null,[171617772.73,4480000]])
 assert.equal(at('2026-12-30').source,'Theo 2026-12-29')
 assert.deepEqual(at(a).amounts,[[150000000,0],[0,0],[0,0]])
 assert.equal(at('2027-01-02').source,'Theo 2026-12-29')
 assert.equal(at('2027-01-26').amounts[2],null)
 for(const w of [...weeks,{start:'2026-12-26',end:b,v:all}]){
  const subset=wageRows.filter(r=>r.d>=w.start&&r.d<=w.end)
  for(let i=0;i<3;i++)assert.ok(Math.abs(subset.reduce((n,r)=>n+(r.amounts[i]?.reduce((x,y)=>x+y)??0),0)-w.v[8+i])<0.01)
 }
 assert.match(html,/661\.123\.636,38/)
 assert.match(html,/52\.469\.500/)
})
