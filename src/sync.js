// Old cost and ST keys are never replaced by downloaded data.
const financeSync=(()=>{
 let session=null
 const keyPattern=/^(?:processing20[0-9][0-9]|(?:adjust|goals|income|calendar|fx)?20\d\d-(?:0[1-9]|1[0-2])|(?:shift)?20\d\d-W\d\d|(?:hours|meal|other|holiday)?20\d\d-\d\d-\d\d)$/
 function check(p){
  if(!p||!p.cost||Array.isArray(p.cost)||typeof p.cost!=='object'||!Array.isArray(p.st))throw Error()
  for(const [k,v] of Object.entries(p.cost)){
   if(!keyPattern.test(k)||!Array.isArray(v)||!v.every(Number.isFinite))throw Error()
  }
  for(const r of p.st){
   if(!r||typeof r.m!=='string'||/[<>]/.test(r.m)||!/^20\d\d-\d\d-\d\d$/.test(r.d)||!Number.isFinite(r.v)||(r.old!=null&&!Number.isFinite(r.old)))throw Error()
  }
  return p
 }
 function original(){
  const cost=JSON.parse(localStorage.getItem(userKey+'cost')??'{}')
  const st=JSON.parse(localStorage.getItem(userKey+'st')??'[]')
  if(!cost||Array.isArray(cost)||typeof cost!=='object')throw Error()
  return check({cost:Object.fromEntries(Object.entries(cost).filter(([k])=>keyPattern.test(k))),st})
 }
 const count=p=>Object.keys(p.cost).length+p.st.length
 const summary=p=>Object.keys(p.cost).length+' mục chi phí và kế hoạch, '+p.st.length+' thay đổi ST'
 const draftKey=()=>userKey+'financeDraft'
 function start(remote,rpc){
  const s=session={remote,rpc}
  try{
   if(remote?.revision){
    const cloud=check(remote.payload)
    if(admin&&remote.editor)localStorage.setItem(userKey+'financeEnabled','1')
    const raw=admin&&remote.editor?localStorage.getItem(draftKey()):null
    const draft=raw?JSON.parse(raw):null
    // Retain older drafts for backup, but never use them to calculate or publish.
    if(draft&&(!Number.isSafeInteger(draft.base)||draft.base>remote.revision))throw Error()
    const active=draft?.base===remote.revision
    s.current=active?check(draft.payload):cloud
    s.base=remote.revision
    s.stale=draft&&!active?draft.base:null
    s.raw=raw
    s.dirty=active
    data=s.current.cost;historyST=s.current.st
   }else if(admin&&(localStorage.getItem(draftKey())||localStorage.getItem(userKey+'financeEnabled')))s.blocked=true
  }catch{s.blocked=true}
 }
 function accept(remote,rpc){
  const s=session
  if(!authorized||!s||s.busy||!Number.isSafeInteger(remote?.revision)||remote.revision<=0)return
  if(remote.revision<=(s.remote?.revision||0)&&!s.blocked)return
  check(remote.payload)
  // Keep forms with unsaved input intact. Never submit them against a newer base.
  if(document.querySelector('dialog[open], [data-finance-edit]')){
   if($('syncStatus'))$('syncStatus').textContent='Máy chủ có bản mới. Hãy hoàn tất nhập liệu rồi tải lại trang.'
   return
  }
  start(remote,rpc)
  resetOverview()
  if(page!==2&&page!==8)draw()
 }
 async function refresh(){
  const s=session
  if(!authorized||!s?.rpc||s.refreshing||s.busy||document.hidden)return
  s.refreshing=true
  try{
   const next=await s.rpc({})
   if(session===s)accept(next,s.rpc)
  }catch{
   if(session===s&&$('syncStatus'))$('syncStatus').textContent='Chưa tải được bản mới. Giữ nguyên dữ liệu đang xem.'
  }finally{s.refreshing=false}
 }
 document.addEventListener('input',e=>{
  if(authorized&&admin&&(page===6||page===0&&mode===2)&&e.target.closest('#app form'))e.target.closest('form').dataset.financeEdit='1'
 })
 document.addEventListener('visibilitychange',refresh)
 window.addEventListener('online',refresh)
 window.addEventListener('pageshow',refresh)
 window.addEventListener('focus',refresh)
 function save(k,v){
  const s=session
  if(s?.blocked)throw Error('sync unavailable')
  if(!s?.current){
   if(localStorage.getItem(userKey+'financeEnabled'))throw Error('reload')
   return false
  }
  if(!s.remote.editor||s.busy||localStorage.getItem(draftKey())!==s.raw){
   alert('Dữ liệu đang thay đổi. Tải lại trang trước khi sửa.');throw Error('stale')
  }
  const payload=check({...s.current,[k]:v})
  const raw=JSON.stringify({base:s.base,payload})
  if(s.stale!=null){
   // Archive before replacement. Quota errors leave the original untouched.
   const archive=draftKey()+'Archive'
   const history=JSON.parse(localStorage.getItem(archive)??'[]')
   history.push(JSON.parse(s.raw))
   localStorage.setItem(archive,JSON.stringify(history))
  }
  localStorage.setItem(draftKey(),raw)
  s.stale=null
  Object.assign(s,{current:payload,raw,dirty:true})
  if($('syncStatus'))$('syncStatus').textContent='Bản nháp trên máy. Bấm Đồng bộ để gửi thay đổi.'
  return true
 }
 function panel(){
  const s=session,r=s?.remote
  let local
  try{local=original()}catch{}
  const text=s?.blocked?'Không đọc được bản nháp hoặc máy chủ. Giữ nguyên dữ liệu, chưa thể lưu.':
   !r?'Chưa kết nối kho Supabase. Đang xem dữ liệu trên trình duyệt này.':
   !r.editor?'Tài khoản chỉ được đọc.':!r.revision?'Máy chủ chưa có dữ liệu. Chỉ đồng bộ lần đầu từ máy đã nhập.':
   s.dirty?'Bản nháp trên máy dựa trên phiên bản '+s.base+'. Máy chủ đang ở phiên bản '+r.revision+'.':
   'Đang dùng phiên bản '+r.revision+' · '+summary(s.current)+(s.stale!=null?'. Đã giữ riêng bản nháp từ phiên bản '+s.stale+' trên máy.':'')
  const versions=(r?.history||[]).filter(x=>Number.isInteger(x.revision)&&x.revision<r.revision)
  return '<section style="background:white;padding:16px;margin-bottom:16px;border-radius:10px"><h2>Đồng bộ Quản trị</h2><p id="syncStatus" role="status">'+text+'</p>'+
   '<p>Bản gốc trên máy · '+(local?summary(local):'Không đọc được, hãy giữ nguyên dữ liệu')+'</p>'+
   '<button onclick="financeSync.backup()">Sao lưu dữ liệu và bản nháp trên máy</button> '+
   (r?.editor&&!s.blocked?'<button class="primary" onclick="financeSync.publish()">Đồng bộ dữ liệu lên máy chủ</button> '+
    (s.dirty?'<button onclick="financeSync.discard()">Bỏ nháp và tải bản máy chủ</button> ':'')+
    (versions.length?'<details><summary>Khôi phục phiên bản trước</summary><select id="syncVersion">'+versions.map(x=>'<option value="'+x.revision+'">Bản '+x.revision+' · '+new Date(x.saved_at).toLocaleString('vi-VN')+'</option>').join('')+'</select><button onclick="financeSync.publish(true)">Khôi phục</button></details>':''):'')+
    '<p>Ứng dụng kiểm tra dữ liệu mới khi mở lại. Dữ liệu lương nhạy cảm, chỉ lưu tệp trên thiết bị riêng.</p></section>'
 }
 function download(value,label){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}))
  a.download='IL-SUNG-'+label+'-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 function backup(){
  if(!authorized||!admin)return
  download({cost:localStorage.getItem(userKey+'cost'),st:localStorage.getItem(userKey+'st'),draft:localStorage.getItem(draftKey()),archive:localStorage.getItem(draftKey()+'Archive')},'backup')
 }
 function discard(){
  if(!authorized||!admin||!session?.dirty||session.busy||session.raw!==localStorage.getItem(draftKey()))return
  if(!confirm('Tải tệp sao lưu có dữ liệu lương và bỏ bản nháp trên máy này?'))return
  backup();localStorage.removeItem(draftKey());location.reload()
 }
 async function publish(restore=false){
  const s=session,r=s?.remote
  if(!authorized||!admin||!r?.editor||s.blocked||s.busy)return
  const status=t=>{if(session===s&&$('syncStatus'))$('syncStatus').textContent=t}
  try{
   if(!s.current&&localStorage.getItem(userKey+'financeEnabled'))return status('Kho đã kích hoạt ở tab khác. Hãy tải lại trang.')
   if(s.current&&s.raw!==localStorage.getItem(draftKey()))return status('Bản nháp đã đổi ở tab khác. Hãy tải lại.')
   if(s.dirty&&(restore||s.base!==r.revision))return status('Bản nháp chưa đồng bộ hoặc khác phiên bản. Sao lưu trước khi xử lý.')
   const args={expected:r.revision}
   if(restore){
    const n=Number($('syncVersion').value)
    if(!confirm('Khôi phục bản '+n+' trên mọi máy? Phiên bản hiện tại vẫn còn trong lịch sử.'))return
    args.restore_revision=n
   }else{
    if(r.revision&&!s.dirty)return status('Không có thay đổi mới. Bản gốc trên máy vẫn được giữ riêng.')
    const p=s.current||original()
    if(!count(p))return status('Máy này không có dữ liệu để đồng bộ.')
    if(!confirm('Gửi '+summary(p)+' lên Supabase, gồm dữ liệu lương nếu có?'))return
    args.snapshot=p
   }
   s.busy=true;status('Đang đồng bộ…')
   const next=await s.rpc(args)
   if(session!==s||!authorized)return
   if(next?.revision!==r.revision+1)throw Error()
   check(next.payload)
   if(s.dirty&&localStorage.getItem(draftKey())===s.raw)localStorage.removeItem(draftKey())
   start(next,s.rpc);resetOverview();draw()
   status('Đã đồng bộ phiên bản '+next.revision+' · '+summary(next.payload))
  }catch{status('Chưa xác nhận được đồng bộ. Giữ bản trên máy, tải lại và kiểm tra phiên bản máy chủ.')}
  finally{s.busy=false}
 }
 return {accept,refresh,source:()=>session?.blocked?'Mất kết nối · Kiểm tra Quản trị':session?.dirty?'Bản nháp trên máy':session?.current?'Supabase':'Chi phí trên máy',start,stop(){session=null},panel,save,backup,discard,publish,read:k=>session?.current?.[k]}
})()
