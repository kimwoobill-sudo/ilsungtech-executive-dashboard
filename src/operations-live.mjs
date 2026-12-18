// Read-only report view. Keep ERP amounts separate from browser-entered EA snapshots.
export function mountOperationsLive(root, report, read, initialDate) {
 const doc=root.ownerDocument
 const add=(parent,tag,value)=>{const el=doc.createElement(tag);if(value!=null)el.textContent=String(value);parent.append(el);return el}
 const form=add(root,'form');form.className='row'
 const label=add(form,'label','Ngày báo cáo')
 const date=add(label,'input');date.type='date';date.required=true;date.value=initialDate;date.min='2020-01-01'
 const refresh=add(form,'button','Cập nhật');refresh.type='submit'
 const status=add(root,'p');status.setAttribute('role','status')
 const output=add(root,'div')
 const format=(v,unit='')=>v==null?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:2})+(unit?' '+unit:'')
 const table=(parent,headers,rows)=>{
  const scroll=add(parent,'div');scroll.className='scroll'
  const table=add(scroll,'table'),head=add(table,'thead'),tr=add(head,'tr')
  headers.forEach(h=>add(tr,'th',h));const body=add(table,'tbody')
  rows.forEach(row=>{const tr=add(body,'tr');row.forEach(cell=>add(tr,'td',cell))})
 }
 const cards=items=>{
  const cards=add(output,'div');cards.className='cards'
  items.forEach(([label,value,unit])=>{const card=add(cards,'article');add(card,'b',label);add(card,'strong',format(value,unit)).setAttribute('style','color:#fff')})
 }
 let revision=0
 async function load(){
  if(!date.validity.valid)return
  const id=++revision,day=date.value
  output.replaceChildren();status.textContent='Đang tải NextERP…';refresh.disabled=true
  try{
   const result=await read(day,true,{report})
   if(id!==revision||!root.isConnected)return
   const data=result?.[report]
   if(result?.date!==day||data?.date!==day)throw Error('Invalid report date')
   if(report==='pending'){
    if(data.currency!=='USD'||!Array.isArray(data.codes)||!data.totals)throw Error('Invalid pending report')
    const keys=['current','opening','issued','saving','adjust','offset']
    if(!keys.every(k=>Number.isFinite(data.totals[k])))throw Error('Invalid amounts')
    status.textContent='NextERP · '+data.start+' → '+day+' · USD'
    cards(keys.map((k,i)=>[['Pending Loss hiện tại','Đầu kỳ','Phát sinh','Saving','Điều chỉnh','Offset'][i],data.totals[k],'USD']))
    if(data.warning)add(output,'p',data.warning).setAttribute('role','alert')
    add(output,'p','Số tiền USD được hiển thị riêng, không cộng với dữ liệu EA nhập trên trình duyệt.')
    table(output,['Mã','Tên','Loại','Model','Còn lại (USD)','Số lượng còn lại'],data.codes.map(r=>[r.code,r.name,r.kind,r.models,format(r.remaining),format(r.qty)]))
    if(!data.codes.length)add(output,'p','Không có mã trong báo cáo.')
   }else{
    if(!Array.isArray(data.rows)||!['working','off','active'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)||data.target!=null&&(!Number.isFinite(data.target)||data.target<0)||data.attendance!=null&&(!Number.isFinite(data.attendance)||data.attendance<0||data.attendance>100))throw Error('Invalid manpower report')
    status.textContent='NextERP · Snapshot '+day
    cards([['Có mặt',data.working,'người'],['Nghỉ',data.off,'người'],['Active',data.active,'người'],['Định biên',data.target,''],['Tỷ lệ có mặt',data.attendance,'%']])
    if(data.warning)add(output,'p',data.warning).setAttribute('role','alert')
    if(data.target==null&&!data.warning)add(output,'p','Chưa có định biên hợp lệ; không tính thiếu hụt.')
    table(output,['Bộ phận','Loại lao động','Ca','Có mặt','Nghỉ'],data.rows.map(r=>[r.department,r.type,r.shift,format(r.working),format(r.off)]))
    if(!data.rows.length)add(output,'p','Không có dòng nhân lực trong snapshot.')
   }
  }catch{
   if(id!==revision||!root.isConnected)return
   output.replaceChildren();status.textContent='Không tải được báo cáo NextERP. Kiểm tra quyền truy cập và thử lại; dữ liệu nhập trên trình duyệt không bị thay đổi.'
  }finally{if(id===revision&&root.isConnected)refresh.disabled=false}
 }
 form.onsubmit=e=>{e.preventDefault();load()}
 date.onchange=()=>{revision++;output.replaceChildren();refresh.disabled=false;status.textContent='Bấm Cập nhật để tải ngày đã chọn.'}
 load()
}
