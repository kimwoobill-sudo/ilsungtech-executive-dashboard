import test from 'node:test'
import assert from 'node:assert/strict'
import {mountOperationsLive} from '../src/operations-live.mjs'

// Minimal DOM for renderer behavior; real layout is checked separately in Chromium.
function fixture(){
 const doc={createElement:tag=>new Element(tag)}
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.ownerDocument=doc;this.isConnected=true;this.validity={valid:true};this.attributes={};this.value=''}
  set textContent(value){this.text=String(value);this.children=[]}
  get textContent(){return (this.text||'')+this.children.map(c=>c.textContent).join(' ')}
  append(child){this.children.push(child)}
  replaceChildren(){this.children=[];this.text=''}
  setAttribute(k,v){this.attributes[k]=v}
 }
 const root=new Element('div')
 const all=(node=root)=>[node,...node.children.flatMap(c=>all(c))]
 return {root,all,find:tag=>all().find(n=>n.tag===tag)}
}
const date='2026-01-15'
const settle=()=>new Promise(resolve=>setImmediate(resolve))
const pending=(day=date)=>({date:day,pending:{date:day,start:'2026-01-01',currency:'USD',currencyConfirmed:true,totals:{current:0,opening:0,issued:0,saving:0,adjust:0,offset:0},codes:[],warning:null}})

test('live pending requests selected report and displays zero in USD separately from EA',async()=>{
 const f=fixture(),calls=[]
 mountOperationsLive(f.root,'pending',async(...args)=>{calls.push(args);return pending()},date)
 await settle()
 assert.deepEqual(calls,[[date,true,{report:'pending'}]])
 assert.match(f.root.textContent,/0 USD/)
 assert.doesNotMatch(f.root.textContent,/chưa xác nhận đơn vị/)
 assert.doesNotMatch(f.root.textContent,/Nhập trên trình duyệt/)
 assert.match(f.root.textContent,/Không có mã/)
})

test('live report failure and invalid response clear data and permit retry',async()=>{
 const f=fixture();let attempts=0
 mountOperationsLive(f.root,'pending',async()=>{if(++attempts===1)throw Error('private upstream detail');return pending()},date)
 await settle()
 assert.match(f.root.textContent,/Không tải được báo cáo/)
 assert.doesNotMatch(f.root.textContent,/private upstream detail|0 USD/)
 assert.equal(f.find('button').disabled,false)
 f.find('form').onsubmit({preventDefault(){}});await settle()
 assert.match(f.root.textContent,/0 USD/)
 const invalid=fixture()
 mountOperationsLive(invalid.root,'pending',async()=>pending('2026-01-16'),date)
 await settle();assert.match(invalid.root.textContent,/Không tải được báo cáo/)
})

test('manpower preserves missing target and its warning without inventing a deficit',async()=>{
 const f=fixture()
 mountOperationsLive(f.root,'manpower',async()=>({date,manpower:{date,rows:[],working:0,off:0,active:0,target:null,attendance:null,warning:'Không tải được định biên từ NextERP; không tính thiếu hụt.'}}),date)
 await settle()
 assert.match(f.root.textContent,/Không tải được định biên/)
 assert.match(f.root.textContent,/không tính thiếu hụt/)
 assert.match(f.root.textContent,/Không có dòng nhân lực/)
 assert.match(f.root.textContent,/0 người/)
})

test('pending rejects a different currency rather than showing amounts as USD',async()=>{
 const f=fixture(),result=pending();result.pending.currency='VND'
 mountOperationsLive(f.root,'pending',async()=>result,date)
 await settle()
 assert.match(f.root.textContent,/Không tải được báo cáo/)
 assert.doesNotMatch(f.root.textContent,/0 USD/)
})

test('date change automatically fetches and discards the earlier request',async()=>{
 const f=fixture(),calls=[]
 mountOperationsLive(f.root,'pending',day=>new Promise(resolve=>calls.push({day,resolve})),date)
 const input=f.find('input');input.value='2026-01-16';input.onchange()
 assert.deepEqual(calls.map(x=>x.day),[date,input.value])
 calls[1].resolve(pending(input.value));await settle()
 calls[0].resolve(pending());await settle()
 assert.match(f.root.textContent,/2026-01-16/)
 assert.doesNotMatch(f.root.textContent,/2026-01-15/)
 assert.equal(f.find('button').disabled,false)
})

test('detached report does not render a response after navigation or logout',async()=>{
 const f=fixture();let resolve
 mountOperationsLive(f.root,'pending',()=>new Promise(r=>resolve=r),date)
 f.root.isConnected=false;resolve(pending());await settle()
 assert.doesNotMatch(f.root.textContent,/0 USD/)
})

test('detail search ignores Vietnamese accents and combines with category without refetching',async()=>{
 const f=fixture(),result=pending();let calls=0
 result.pending.codes=[
  {code:'A',name:'Vật liệu nhỏ',kind:'Material',models:'M1',remaining:10,qty:2},
  {code:'B',name:'Rear',kind:'Rear',models:'M2',remaining:0,qty:0}
 ]
 mountOperationsLive(f.root,'pending',async()=>{calls++;return result},date)
 await settle()
 const search=f.all().find(n=>n.type==='search'),filter=f.find('select')
 const lastBody=()=>f.find('tbody')
 search.value='vat lieu';search.oninput()
 assert.match(lastBody().textContent,/Vật liệu nhỏ/)
 assert.doesNotMatch(lastBody().textContent,/Rear/)
 filter.value='Rear';filter.onchange()
 assert.match(f.root.textContent,/Không có kết quả phù hợp/)
 search.value='';search.oninput()
 assert.match(lastBody().textContent,/Rear/)
 assert.equal(calls,1)
 assert.match(f.root.textContent,/0 USD/)
})

test('unconfigured OQC has a separate message and no sample values',async()=>{
 const f=fixture()
 mountOperationsLive(f.root,'quality',async()=>{throw {status:501}},date)
 await settle()
 assert.match(f.root.textContent,/Chưa cấu hình nguồn OQC/)
 assert.equal(f.find('table'),undefined)
})
test('inconsistent manpower totals and wrong pending start fail closed',async()=>{
 const bad=pending()
 bad.pending.start=date
 for(const [report,value] of [['pending',bad],['manpower',{date,manpower:{date,rows:[],working:1,off:0,active:1,attendance:100}}]]){
  const f=fixture()
  mountOperationsLive(f.root,report,async()=>value,date)
  await settle()
  assert.equal(f.root.attributes['data-state'],'error')
 }
})

test('attendance must agree with the snapshot after rounding',async()=>{
 for(const [attendance,state] of [[33.33,'ready'],[30,'error'],[null,'error']]){
  const f=fixture()
  const manpower={date,working:1,off:2,active:3,attendance,rows:[{department:'A',type:'CT',shift:'Day',working:1,off:2}]}
  mountOperationsLive(f.root,'manpower',async()=>({date,manpower}),date)
  await settle()
  assert.equal(f.root.attributes['data-state'],state)
 }
})

test('long reports paginate after filtering, clear filters and keep totals',async()=>{
 const f=fixture(),result=pending()
 result.pending.codes=Array.from({length:101},(_,i)=>({code:'P-'+i,name:'Item',kind:'K',models:'M',remaining:0,qty:i}))
 let requests=0
 mountOperationsLive(f.root,'pending',async()=>{requests++;return result},date)
 await settle()
 const button=label=>f.all().find(n=>n.tag==='button'&&n.textContent===label)
 const body=()=>f.find('tbody')
 assert.equal(body().children.length,50)
 button('Trang sau').onclick()
 assert.match(body().textContent,/P-50/)
 button('Trang sau').onclick()
 assert.equal(body().children.length,1)
 assert.equal(button('Trang sau').disabled,true)
 button('Trang trước').onclick()
 assert.match(f.root.textContent,/Trang 2 \/ 3/)
 const search=f.all().find(n=>n.type==='search')
 search.value='P-100';search.oninput()
 assert.equal(body().children.length,1)
 button('Xóa bộ lọc').onclick()
 assert.match(body().textContent,/P-0 /)
 assert.match(f.root.textContent,/Trang 1 \/ 3/)
 assert.equal(requests,1)
})

test('OQC compares the selected month with strict thresholds and distinguishes no inspection',async()=>{
 const f=fixture(),days=[]
 const rows=[{line:'A',inspected:100,defective:1},{line:'B',inspected:100,defective:2},{line:'C',inspected:0,defective:0}]
 mountOperationsLive(f.root,'quality',async date=>({date,quality:{date,rows,goal:date==='2026-01-15'?1:2}}),date,{
  today:'2026-02-01',onDate:d=>days.push(d)
 })
 await settle()
 assert.match(f.root.textContent,/1 line vượt ngưỡng · 1 line chưa kiểm/)
 assert.match(f.find('tbody').children[0].textContent,/Trong ngưỡng/)
 const filter=f.find('select')
 filter.value='Vượt ngưỡng';filter.onchange()
 assert.equal(f.find('tbody').children.length,1)
 assert.match(f.find('tbody').textContent,/B /)
 f.all().find(n=>n.textContent==='Hôm nay').onclick()
 await settle()
 assert.deepEqual(days,[date,'2026-02-01'])
 assert.match(f.root.textContent,/0 line vượt ngưỡng · 1 line chưa kiểm/)
})

test('auth errors explain the next step without exposing server details',async()=>{
 for(const [status,message] of [[401,/đăng nhập lại/],[403,/bị từ chối/]]){
  const f=fixture()
  mountOperationsLive(f.root,'pending',async()=>{throw {status,message:'hidden detail'}},date)
  await settle()
  assert.match(f.root.textContent,message)
  assert.doesNotMatch(f.root.textContent,/hidden detail/)
  assert.equal(f.find('button').disabled,false)
 }
})

test('filtered OQC uses weighted counts and sorts missing rates last in either direction',async()=>{
 const f=fixture()
 const rows=[['A0',0,0],['A1',10,2],['A2',90,0],['B',100,80]].map(([line,inspected,defective])=>({line,inspected,defective}))
 mountOperationsLive(f.root,'quality',async()=>({date,quality:{date,rows}}),date)
 await settle()
 const search=f.all().find(n=>n.type==='search'),order=f.all().find(n=>n.attributes['aria-label']==='Sắp xếp')
 search.value='A';search.oninput()
 assert.match(f.root.textContent,/Tổng sau lọc · SL kiểm 100 · SL lỗi 2 · OQC 2 %/)
 for(const [direction,first] of [['asc','A2'],['desc','A1']]){
  order.value=direction;order.onchange()
  const body=f.find('tbody').children
  assert.equal(body[0].children[0].textContent,first)
  assert.equal(body.at(-1).children[0].textContent,'A0')
 }
 search.value='A0';search.oninput()
 assert.match(f.root.textContent,/SL lỗi 0 · OQC —/)
 search.value='missing';search.oninput()
 assert.doesNotMatch(f.root.textContent,/Tổng sau lọc/)
})

test('pending sorts signed numbers across pages and totals all matching codes',async()=>{
 const f=fixture(),result=pending()
 result.pending.codes=Array.from({length:52},(_,i)=>({code:'P'+i,name:'Part',kind:i===51?'Other':'Metal',models:'M',remaining:i-1,qty:0}))
 mountOperationsLive(f.root,'pending',async()=>result,date)
 await settle()
 const [filter,order]=f.all().filter(n=>n.tag==='select')
 filter.value='Metal';filter.onchange()
 order.value='desc';order.onchange()
 assert.equal(f.find('tbody').children[0].children[0].textContent,'P50')
 assert.match(f.root.textContent,/Tồn theo mã 1.224 USD/)
 f.all().find(n=>n.textContent==='Trang sau').onclick()
 assert.match(f.find('tbody').textContent,/P0 .* -1 /)
 f.all().find(n=>n.textContent==='Xóa bộ lọc').onclick()
 assert.equal(order.value,'')
 assert.doesNotMatch(f.root.textContent,/Tổng sau lọc/)
})

test('NextERP supplies yesterday when the quality snapshot omits it',async()=>{
 const f=fixture(),days=[]
 mountOperationsLive(f.root,'quality',async day=>{
  days.push(day)
  return {date:day,quality:{date:day,rows:[{line:'Line A',inspected:100,defective:day===date?2:1}]}}
 },date,{available:true})
 await settle()
 assert.deepEqual(days,[date,'2026-01-14'])
 assert.match(f.root.textContent,/Ngày trước 1 %/)
 assert.match(f.root.textContent,/⚠/)
})
test('unavailable service never calls a legacy report or opens manual entry',async()=>{
 const f=fixture()
 let calls=0
 mountOperationsLive(f.root,'quality',()=>{calls++},date,{available:false})
 await settle()
 assert.equal(calls,0)
 assert.match(f.root.textContent,/Máy chủ chưa bật/)
 assert.doesNotMatch(f.root.textContent,/Nhập|trình duyệt/)
})

test('poll follows production day, pauses with filters, and never polls a historical or detached view',async()=>{
 const f=fixture(),calls=[]
 let today=date
 const poll=mountOperationsLive(f.root,'pending',async day=>{calls.push(day);return pending(day)},date,{today,currentDay:()=>today})
 await settle()
 await poll(Date.now()+1000)
 assert.deepEqual(calls,[date])
 const output=f.all().find(el=>el.className==='opsLiveOutput')
 output.querySelector=()=>({value:'filter'})
 await poll(Date.now()+301000)
 assert.equal(calls.length,1)
 output.querySelector=()=>null
 await poll(Date.now()+301000)
 assert.equal(calls.length,2)
 today='2026-01-16'
 await poll()
 assert.equal(calls.at(-1),today)
 const field=f.find('input')
 field.value=date;field.onchange()
 await settle()
 await poll(Date.now()+301000)
 assert.deepEqual(calls,[date,date,today,date])
 f.root.isConnected=false
 await poll(Date.now()+601000)
 assert.equal(calls.length,4)
})


test('Pending Loss displays owner-confirmed USD when ERP omits its currency field',async()=>{
 const f=fixture(),value=pending()
 value.pending.currencyConfirmed=false
 value.pending.totals.current=123
 value.pending.codes=[{code:'M',name:'Part',kind:'Rear',models:'S',remaining:123,qty:10}]
 mountOperationsLive(f.root,'pending',async()=>value,date)
 await settle()
 assert.match(f.root.textContent,/123 USD/)
 assert.doesNotMatch(f.root.textContent,/chưa rõ đơn vị|chưa xác nhận đơn vị/)
})
