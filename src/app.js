import {createClient} from '@supabase/supabase-js'
const el=x=>document.getElementById(x),status=el('status'),out=el('results'),date=el('date')
date.value=new Date(Date.now()-3600000).toISOString().slice(0,10)
const num=v=>Number.isFinite(v)?v.toLocaleString('vi-VN'):'—'
function add(root,tag,text,css=''){let n=document.createElement(tag);n.className=css;n.textContent=text;root.append(n);return n}
function render({kpi,rows,hours}){
 if(!kpi){status.textContent='Chưa có dữ liệu ngày đã chọn';return}
 status.textContent='ERPNext · Cập nhật '+kpi.last_update
 let cards=add(out,'div','','cards')
 for(let [title,val] of [['Sản lượng (EA)',num(kpi.output)],['Hiệu suất ST',kpi.eff_st==null?'—':num(kpi.eff_st)+'%'],['Line hoạt động',num(kpi.lines_running)],['Model',num(kpi.models_running)]]){
 let c=add(cards,'article','');add(c,'b',title);add(c,'strong',val)}
 let g=add(out,'div','','grid')
 for(let [title,data] of [['Sản lượng theo giờ',hours],['Line và model',rows.sort((a,b)=>b.output-a.output)]]){
 let card=add(g,'article','');add(card,'h2',title);let max=Math.max(1,...data.map(x=>x.output))
 for(let x of data){let r=add(card,'div','','pairbar'),l=add(r,'div','','row');add(l,'b',x.label||[x.line,x.model].join(' · '));add(l,'span',num(x.output)+' EA');let bar=add(add(r,'div','','split'),'div','');bar.style.background='#0e9773';bar.style.width=100*x.output/max+'%'}}
}
async function main(){
 let {url,publishableKey}=await (await fetch('./config.json',{cache:'no-store'})).json()
 if(!url||!publishableKey){status.textContent='Đang thiết lập kết nối. Dữ liệu nội bộ chưa được mở.';return}
 const client=createClient(url,publishableKey,{auth:{flowType:'pkce',storage:sessionStorage,storageKey:'ils-executive'}})
 let seq=0
 async function load(){
 let id=++seq
 out.replaceChildren();status.textContent='Đang đọc ERPNext…'
 try{
 const {data:{session}}=await client.auth.getSession()
 if(id!==seq)return
 el('login').hidden=!!session;el('logout').hidden=!session;el('filters').hidden=!session
 if(!session){
 el('login').disabled=true
 status.textContent='Đang kiểm tra đăng nhập Google…'
 const settings=await fetch(url+'/auth/v1/settings',{headers:{apikey:publishableKey},cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(!settings.ok)throw Error()
 const enabled=(await settings.json()).external?.google===true
 if(id!==seq)return
 if(!enabled){status.textContent='Đang thiết lập đăng nhập Google. Dữ liệu nội bộ chưa được mở.';return}
 el('login').disabled=false
 status.textContent='Dành cho tài khoản Google đã được phê duyệt';return}
 const res=await fetch(url+'/functions/v1/production?date='+encodeURIComponent(date.value),{headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.timeout(32000)})
 if(id!==seq)return
 if(!res.ok){status.textContent=res.status===403?'Tài khoản chưa được cấp quyền':res.status===401?'Phiên đăng nhập đã hết hạn':'Chưa đọc được báo cáo ERPNext';return}
 const data=await res.json();if(id===seq&&data.date===date.value)render(data)
 }catch{if(id===seq){out.replaceChildren();status.textContent='Lỗi kết nối. Vui lòng thử lại.'}}
 }
 el('login').onclick=()=>client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}})
 el('logout').onclick=async()=>{seq++;out.replaceChildren();await client.auth.signOut({scope:'local'});location.reload()}
 date.onchange=el('refresh').onclick=load
 await load();setInterval(load,300000)
}
main().catch(()=>status.textContent='Cần kiểm tra cấu hình đăng nhập.')
