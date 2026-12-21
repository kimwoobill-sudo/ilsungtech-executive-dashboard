import test from 'node:test'
import assert from 'node:assert/strict'
import {operationsReader} from '../supabase/functions/production/reader.mjs'
test('movement counts official Employee effective dates and excludes other types',async()=>{
 const date='2026-12-21',seen=[]
 const request=async(url,init)=>{
  const u=new URL(url)
  if(u.pathname==='/api/resource/Employee'){
   const fields=JSON.parse(u.searchParams.get('fields')),filters=JSON.parse(u.searchParams.get('filters'))
   seen.push({fields,filters})
   const field=fields.includes('relieving_date')?'relieving_date':'date_of_joining'
   return Response.json({data:[{employment_type:'Chính thức',[field]:'2026-12-15',status:'Left'},{employment_type:'Thời vụ ngắn hạn',[field]:'2026-12-15',status:'Left'}]})
  }
  if(u.pathname.includes('standard'))return new Response('',{status:403})
  return Response.json({message:{period:'day',date,from_date:date,to_date:date,current:[{dept:'PROD',etype:'CT',shift:'Day',work:1,total:1}],daily:[{key:date,work:1,total:1}]}})
 }
 const r=await operationsReader(()=>'fixture',request).read('manpower',date)
 assert.deepEqual(r.movement.events,[{date:'2026-12-15',joined:1,left:1}])
 assert.ok(seen[1].filters.some(f=>f[0]==='status'&&f[2]==='Left'))
 assert.ok(seen.every(r=>!r.fields.includes('employee_name')))
})
