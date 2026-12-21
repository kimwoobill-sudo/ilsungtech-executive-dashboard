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
 const dependencies={month:'2026-12',ledgerRange:()=>({a,b,forecast:false}),day,dates,monthlyCosts:()=>[31,0,0,0,0,0,'',0,0,0],
 working:()=>true,costsFor:()=>({cost:[60,5,2,4],salary:[10,20,30,0,0],gaps:[],total:71}),
 ledger:{rows:dates(a,b).map(d=>({d,amount:100,qty:1})),missing:0},data,distributed:()=>0,short:d=>d,
 sum:xs=>xs.reduce((a,b)=>a+b,0),wk}
 const fn=new Function(...Object.keys(dependencies),src.slice(src.indexOf('function weekly(){'),src.indexOf('function weeklyTV('))+';return weekly()')
 const result=fn(...Object.values(dependencies))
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
 for(const i of [7,8,9,10,13,14,15,16,18,20])assert.equal(result.weeks.reduce((n,r)=>n+r.v[i],0),result.all[i])
})
