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
const pending=(day=date)=>({date:day,pending:{date:day,start:'2026-01-01',currency:'USD',totals:{current:0,opening:0,issued:0,saving:0,adjust:0,offset:0},codes:[],warning:null}})

test('live pending requests selected report and displays zero in USD separately from EA',async()=>{
 const f=fixture(),calls=[]
 mountOperationsLive(f.root,'pending',async(...args)=>{calls.push(args);return pending()},date)
 await settle()
 assert.deepEqual(calls,[[date,true,{report:'pending'}]])
 assert.match(f.root.textContent,/0 USD/)
 assert.match(f.root.textContent,/USD là giả định/)
 assert.match(f.root.textContent,/không cộng với dữ liệu EA/)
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

test('date changes discard an older request and stale values until refresh',async()=>{
 const f=fixture();let resolve
 mountOperationsLive(f.root,'pending',()=>new Promise(r=>resolve=r),date)
 const input=f.find('input');input.value='2026-01-16';input.onchange()
 resolve(pending());await settle()
 assert.doesNotMatch(f.root.textContent,/0 USD/)
 assert.match(f.root.textContent,/Bấm Cập nhật/)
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
 const lastBody=()=>f.all().filter(n=>n.tag==='tbody').at(-1)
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
