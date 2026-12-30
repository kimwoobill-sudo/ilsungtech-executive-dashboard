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
