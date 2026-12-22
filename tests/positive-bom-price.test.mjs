import test from 'node:test'
import assert from 'node:assert/strict'
import {operationsReader} from '../supabase/functions/production/reader.mjs'
const date='2026-12-21',start='2026-12-01'
const payload=()=>({period:'custom',from_date:start,to_date:date,opening:{amount:0},issued:{amount:0},saving:{amount:0},current:{amount:0},counted_from:start,generated_at:date,codes:[],positive_rows:[{code:'A',name:'Material',kind:'vl',model:'M',state:'Còn dương',left:100,file_date:start,amount:999,left_amount:9999}]})
const env=k=>({ERP_KEY:'fixture',ERP_SECRET:'fixture'})[k]
test('positive USD uses current BOM form prices, retaining missing prices and real zero',async()=>{
 for(const rate of [2.5,0,null,-1,'2.5']){
  const calls=[]
  const reader=operationsReader(env,async(url,opts)=>{
   calls.push(url)
   if(url.endsWith('get_materials_info')){
    assert.equal(opts.method,'POST')
    assert.deepEqual(JSON.parse(opts.body.get('item_codes')),['A'])
    return Response.json({message:{A:{name:'A',rate_usd:rate}}})
   }
   return Response.json({message:payload()})
  })
  const result=await reader.read('pending',date)
  assert.equal(result.positiveCodes[0].value,typeof rate==='number'&&rate>=0?rate*100:null)
  assert.equal(calls.length,2)
 }
})
test('price permission failure preserves pending totals and reports missing valuation',async()=>{
 const reader=operationsReader(env,async url=>url.endsWith('get_materials_info')?new Response('',{status:403}):Response.json({message:payload()}))
 const result=await reader.read('pending',date)
 assert.equal(result.totals.current,0)
 assert.equal(result.positiveCodes[0].value,null)
 assert.match(result.warning,/BOM Manager/)
})
