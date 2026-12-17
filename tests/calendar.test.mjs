import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../src/executive.js',import.meta.url),'utf8')
const day=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const dates=(a,b)=>Array.from({length:(Date.parse(b)-Date.parse(a))/86400000+1},(_,i)=>day(a,i))
const data={}
const {weekDays,working,distributed}=new Function('data','day','dates',src.slice(src.indexOf('function distributed('),src.indexOf('function calendarForm('))+';return {weekDays,working,distributed}')(data,day,dates)
test('December Saturdays receive an allocation, Sundays do not',()=>{
 const days=dates('2026-12-01','2026-12-31').filter(working)
 assert.equal(days.length,27)
 for(const n of ['05','12'])assert.ok(distributed(2571212101,'2026-12-'+n,days)>0)
 assert.equal(distributed(2571212101,'2026-12-06',days),0)
 assert.equal(days.reduce((t,d)=>t+distributed(2571212101,d,days),0),2571212101)
})
test('Viettech allocated exactly once across month boundary with custom dates',()=>{
 data['calendar2026-12']=[1,2,4,5]
 const days=weekDays('2026-12-05')
 assert.deepEqual(days,['2026-11-30','2026-12-01','2026-12-02','2026-12-04','2026-12-05'])
 assert.equal(days.reduce((t,d)=>t+distributed(1000003,d,days),0),1000003)
})
