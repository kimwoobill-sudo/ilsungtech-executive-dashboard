import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const code=readFileSync(new URL('../src/sync.js',import.meta.url),'utf8')
const payload=n=>({cost:{'2026-12':[n]},st:[{m:'X',d:'2026-12-01',v:n}]})
const remote=n=>({revision:n,editor:true,payload:payload(n)})
const key='u.financeDraft'
function setup(base){
 const store=new Map(),events={}
 if(base)store.set(key,JSON.stringify({base,payload:payload(99)}))
 const on=(name,fn)=>events[name]=fn
 const ctx={document:{hidden:false,addEventListener:on,querySelector:()=>null},window:{addEventListener:on},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},userKey:'u.',admin:true,authorized:true,page:6,resetOverview(){},draw(){},$:()=>null}
 const sync=vm.runInNewContext(code+';financeSync',ctx)
 return {sync,store,events,ctx}
}
test('v6 draft retained separately while v8 supplies both costs and ST',()=>{
 const {sync,store,ctx}=setup(6)
 const raw=store.get(key)
 sync.start(remote(8))
 assert.equal(ctx.data['2026-12'][0],8)
 assert.equal(ctx.historyST[0].v,8)
 assert.equal(sync.source(),'Supabase')
 assert.equal(store.get(key),raw)
 sync.save('cost',payload(10).cost)
 assert.equal(JSON.parse(store.get(key)).base,8)
 assert.deepEqual(JSON.parse(store.get(key+'Archive')),[JSON.parse(raw)])
})
test('resume refresh keeps same revision edits and adopts newer server snapshot',async()=>{
 const {sync,ctx,events,store}=setup(8)
 let version=8
 sync.start(remote(8),async()=>remote(version))
 await events.focus()
 assert.equal(ctx.data['2026-12'][0],99)
 version=9
 ctx.document.hidden=true
 await events.visibilitychange()
 assert.equal(ctx.data['2026-12'][0],99)
 ctx.document.hidden=false
 await events.visibilitychange()
 assert.equal(ctx.data['2026-12'][0],9)
 assert.equal(JSON.parse(store.get(key)).base,8)
})
test('late response cannot replace next session',async()=>{
 const {sync,ctx}=setup()
 let resolve
 sync.start(remote(8),()=>new Promise(r=>resolve=r))
 const pending=sync.refresh()
 sync.stop()
 sync.start(remote(2))
 resolve(remote(9))
 await pending
 assert.equal(ctx.data['2026-12'][0],2)
})
test('reconnect after failure and defer while form is being edited',async()=>{
 const {sync,ctx,events}=setup()
 sync.start(null,async()=>remote(9))
 ctx.document.querySelector=()=>({})
 await events.online()
 assert.equal(ctx.data,undefined)
 ctx.document.querySelector=()=>null
 await events.pageshow()
 assert.equal(ctx.data['2026-12'][0],9)
})

test('paid holiday amount and work calendar sync together',()=>{
 const {sync}=setup()
 const state=remote(1)
 state.payload.cost['holiday2027-01-01']=[100]
 state.payload.cost['calendar2027-01']=[2,4]
 sync.start(state)
 assert.equal(sync.read('cost')['holiday2027-01-01'][0],100)
})
