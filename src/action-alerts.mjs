import {modelName} from './loss-panels.mjs'

const fmt=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2})
const vn=d=>d.split('-').reverse().join('/')
const top=rows=>rows.filter(r=>r.value>0).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'vi')).slice(0,3)

export function lossAlerts(rows,byModel=false){
 if(!Array.isArray(rows)||!rows.length)return null
 const totals=new Map()
 for(const row of rows){
  const name=byModel?modelName(row):row.line?.trim()||'Chưa rõ line'
  const value=byModel?row.issued:row.amount
  if(!Number.isFinite(value))return null
  totals.set(name,(totals.get(name)||0)+value)
 }
 return top(Array.from(totals,([name,value])=>({name,value}))).map(r=>[r.name,fmt(r.value)+' USD'])
}

export function oqcAlerts(rows){
 if(!Array.isArray(rows)||!rows.length)return null
 // Older snapshots count defective units by line and provide only rates by model.
 if(rows.every(r=>Number.isFinite(r.defective))){
  return top(rows.map(r=>({name:r.line,value:r.defective,rate:r.rate})))
   .map(r=>[r.name,fmt(r.value)+' EA lỗi'+(Number.isFinite(r.rate)?' · '+fmt(r.rate)+'%':'')])
 }
 if(rows.some(r=>!Number.isFinite(r.ng)))return null
 return top(rows.map(r=>({name:r.line||r.label||'Chưa xác định',value:r.ng,output:r.output})))
  .map(r=>[r.name,fmt(r.value)+' lỗi'+(r.output>0?' · '+fmt(100*r.value/r.output)+'%':'')])
}

export async function recentLosses(end,readRevenue,calculate){
 const days=Array.from({length:3},(_,i)=>new Date(Date.parse(end)-86400000*i).toISOString().slice(0,10))
 const results=await Promise.all(days.map(async date=>{
  try{
   const r=await readRevenue(date)
   if(!Number.isFinite(r?.amount)||r.missing)return null
   return calculate(date,r.amount)
  }catch{return null}
 }))
 const items=[],unknown=[]
 results.forEach((r,i)=>{
  if(!Number.isFinite(r?.profit)){unknown.push(vn(days[i]));return}
  if(r.profit<0)items.push([vn(days[i]),fmt(r.profit)+' VND'+(r.partial?' · Tạm tính':'')])
  else if(r.partial)unknown.push(vn(days[i]))
 })
 return {items,unknown}
}
