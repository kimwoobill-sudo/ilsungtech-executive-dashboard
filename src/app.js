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
 const client=createClient(url,publishableKey,{auth:{detectSessionInUrl:false,flowType:'pkce',storage:sessionStorage,storageKey:'ils-executive'}})
 const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1))
 const code=query.get('code'), failure=query.get('error')||hash.get('error')
 let notice=sessionStorage.getItem('ils-pending')?'Chưa nhận được xác nhận từ Google. Hãy thử lại trong cùng tab.':''
 sessionStorage.removeItem('ils-pending')
 if(code||failure||hash.has('access_token')){
 history.replaceState(null,'',location.pathname)
 if(failure)notice=failure==='access_denied'?'Google chưa cấp quyền hoặc bạn đã hủy đăng nhập.':'Supabase không hoàn tất xác thực Google. Kiểm tra nhật ký Auth.'
 else if(!code||!sessionStorage.getItem('ils-executive-code-verifier')&&!query.has('sb_flow_id'))notice='Thiếu mã xác minh. Hãy đăng nhập lại trong cùng tab.'
 else {
 status.textContent='Đang xác nhận phiên Google…'
 try{
 const {error}=await client.auth.exchangeCodeForSession(code,{flowId:query.get('sb_flow_id')||undefined})
 notice=error?'Không tạo được phiên đăng nhập. Hãy thử lại trong cùng tab.':''
 }catch{notice='Không kết nối được Supabase khi xác nhận đăng nhập.'}
 }
 }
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
 status.textContent=notice||'Dành cho tài khoản Google đã được phê duyệt';return}
 status.textContent='Đã đăng nhập · Đang kiểm tra quyền xem báo cáo…'
 const res=await fetch(url+'/functions/v1/production?date='+encodeURIComponent(date.value),{headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.timeout(32000)})
 if(id!==seq)return
 if(!res.ok){status.textContent=res.status===404?'Đã đăng nhập · API sản xuất chưa sẵn sàng':res.status===403?'Tài khoản chưa được cấp quyền':res.status===401?'Phiên đăng nhập đã hết hạn':'Chưa đọc được báo cáo ERPNext';return}
 const data=await res.json();if(id===seq&&data.date===date.value)render(data)
 }catch{if(id===seq){out.replaceChildren();status.textContent='Lỗi kết nối. Vui lòng thử lại.'}}
 }
 el('login').onclick=async()=>{
 el('login').disabled=true
 status.textContent='Đang chuyển sang Google…'
 try{
 sessionStorage.setItem('ils-pending','1')
 const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('./',location.href).href,queryParams:{prompt:'select_account'}}})
 if(error)throw error
 }catch{el('login').disabled=false;status.textContent='Không mở được Google. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.'}
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 el('logout').onclick=async()=>{seq++;out.replaceChildren();await client.auth.signOut({scope:'local'});location.reload()}
 date.onchange=el('refresh').onclick=load
 await load();setInterval(load,300000)
}
main().catch(()=>status.textContent='Cần kiểm tra cấu hình đăng nhập.')
