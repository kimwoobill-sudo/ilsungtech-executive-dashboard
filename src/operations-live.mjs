import {qualityPayload} from '../supabase/functions/production/operations.mjs'
// Read-only report view. Keep ERP amounts separate from browser-entered EA snapshots.
export function mountOperationsLive(root, report, read, initialDate, options={}) {
 const doc=root.ownerDocument
 const add=(parent,tag,value)=>{const el=doc.createElement(tag);if(value!=null)el.textContent=String(value);parent.append(el);return el}
 root.className='operationsLive'
 const form=add(root,'form');form.className='row opsLiveToolbar'
 const heading=add(form,'div');add(heading,'b',report==='quality'?'Chất lượng OQC theo line':report==='pending'?'Theo dõi giá trị Pending Loss':'Ảnh chụp nhân lực theo ngày');add(heading,'small','Nguồn NextERP · Chỉ đọc')
 const label=add(form,'label','Ngày báo cáo')
 const date=add(label,'input');date.type='date';date.required=true;date.value=initialDate;date.min='2020-01-01'
 if(options.today)date.max=options.today
 const refresh=add(form,'button','Cập nhật');refresh.type='submit'
 if(options.today){
  const reset=add(form,'button','Hôm nay');reset.type='button'
  reset.onclick=()=>{date.value=options.today;load()}
 }
 const status=add(root,'p');status.className='opsLiveStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite')
 const output=add(root,'div');output.className='opsLiveOutput'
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
 const panel=(title,note)=>{const el=add(output,'article');el.className='opsLivePanel';add(el,'h2',title);if(note)add(el,'p',note).className='sub';return el}
 const empty=(parent,title,note)=>{const el=add(parent,'div');el.className='opsLiveEmpty';add(el,'b',title);if(note)add(el,'p',note)}
 const bars=(parent,rows,unit)=>{
  const max=rows.reduce((value,r)=>Math.max(value,r[1]),1)
  rows.forEach(([name,value])=>{
   const el=add(parent,'div');el.className='opsLiveBar'
   const label=add(el,'div');add(label,'span',name);add(label,'b',format(value,unit))
   const track=add(el,'div');track.className='opsLiveTrack'
   add(track,'span').setAttribute('style','width:'+Math.min(100,100*value/max)+'%')
  })
 }
 const details=(title,headers,rows,searchValues,filterValues,filterLabel,records)=>{
  const el=panel(title),tools=add(el,'div');tools.className='opsLiveFilters'
  const label=add(tools,'label','Tìm kiếm');const search=add(label,'input');search.type='search';search.placeholder=report==='quality'?'Tên line…':report==='pending'?'Mã, tên hoặc model…':'Bộ phận hoặc loại lao động…';search.setAttribute('aria-label','Tìm trong báo cáo')
  const filterLabelEl=add(tools,'label',filterLabel),filter=add(filterLabelEl,'select');filter.setAttribute('aria-label',filterLabel)
  const all=add(filter,'option','Tất cả');all.value=''
  const values=[...new Set(filterValues)].sort((a,b)=>a.localeCompare(b,'vi'))
  values.forEach(value=>{add(filter,'option',value).value=value})
  const metric=report==='quality'?'OQC':report==='pending'?'Tồn USD':'Có mặt'
  const key=report==='quality'?'rate':report==='pending'?'remaining':'working'
  const order=add(add(tools,'label','Sắp xếp'),'select')
  order.setAttribute('aria-label','Sắp xếp')
  add(order,'option','Thứ tự NextERP').value=''
  add(order,'option',metric+' giảm dần').value='desc'
  add(order,'option',metric+' tăng dần').value='asc'
  const subtotal=add(el,'p');subtotal.className='opsLiveSubtotal';subtotal.setAttribute('role','status')
  const summarize=indices=>{
   const sum=field=>indices.reduce((total,i)=>total+records[i][field],0)
   if(report==='pending'){
    const amount=sum('remaining')
    return 'Tồn theo mã '+format(Number.isFinite(amount)?amount:null,'USD')
   }
   if(report==='quality'){
    const n=sum('inspected'),bad=sum('defective')
    return 'SL kiểm '+format(n)+' · SL lỗi '+format(bad)+' · OQC '+format(n?100*bad/n:null,'%')
   }
   const working=sum('working'),off=sum('off'),active=working+off
   return 'Có mặt '+format(working)+' · Nghỉ '+format(off)+' · Tỷ lệ có mặt '+format(active?100*working/active:null,'%')
  }
  const count=add(tools,'p');count.className='sub';count.setAttribute('role','status')
  const clear=add(tools,'button','Xóa bộ lọc');clear.type='button'
  const pager=add(el,'div');pager.className='row'
  const previous=add(pager,'button','Trang trước'),position=add(pager,'span'),next=add(pager,'button','Trang sau')
  position.setAttribute('role','status')
  const body=add(el,'div'),size=50
  let page=0,indices=[]
  const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase()
  const showPage=()=>{
   const pages=Math.ceil(indices.length/size)
   pager.hidden=pages<=1
   previous.disabled=page===0;next.disabled=page+1>=pages
   position.textContent=pages>1?'Trang '+(page+1)+' / '+pages:''
   body.replaceChildren()
   if(!indices.length){empty(body,'Không có kết quả phù hợp','Thử từ khóa khác hoặc chọn Tất cả.');return}
   table(body,headers,indices.slice(page*size,(page+1)*size).map(i=>rows[i]))
  }
  previous.onclick=()=>{if(page>0){page--;showPage()}}
  next.onclick=()=>{if((page+1)*size<indices.length){page++;showPage()}}
  const render=()=>{
   page=0;const term=normalize(search.value.trim())
   indices=rows.map((_,i)=>i).filter(i=>(!term||normalize(searchValues[i]).includes(term))&&(!filter.value||filterValues[i]===filter.value))
   const filtered=!!(term||filter.value)
   subtotal.hidden=!filtered||!indices.length
   subtotal.textContent=subtotal.hidden?'':'Tổng sau lọc · '+summarize(indices)
   if(order.value)indices.sort((i,j)=>{
    const a=records[i][key],b=records[j][key]
    if(a==null||b==null)return Number(a==null)-Number(b==null)
    return order.value==='asc'?a-b:b-a
   })
   count.textContent=indices.length+' / '+rows.length+' dòng'
   clear.disabled=!search.value&&!filter.value&&!order.value
   showPage()
  }
  clear.onclick=()=>{search.value='';filter.value='';order.value='';render()}
  search.oninput=render;filter.onchange=render;order.onchange=render;render()
 }
 let revision=0
 async function load(){
  if(!root.isConnected||!date.validity.valid)return
  const id=++revision,day=date.value
  options.onDate?.(day)
  output.replaceChildren();status.textContent='Đang tải NextERP…';root.setAttribute('data-state','loading');output.setAttribute('aria-busy','true');refresh.disabled=true
  try{
   const result=await read(day,true,{report})
   if(id!==revision||!root.isConnected)return
   const data=result?.[report]
   if(result?.date!==day||data?.date!==day)throw Error('Invalid report date')
   if(report==='quality'){
    const q=qualityPayload(data,day)
    status.textContent='NextERP · OQC · '+day
    if(!q.rows.length){
     empty(output,'Chưa có dữ liệu OQC','Chọn ngày khác để đối chiếu.')
    }else{
     cards([['SL kiểm',q.inspected],['SL lỗi',q.defective],['OQC ngày',q.rate,'%']])
     add(output,'p','OQC = tổng số sản phẩm lỗi / tổng số sản phẩm kiểm. Dấu — khi chưa có số kiểm.')
     const goal=options.qualityGoal?.(day)
     const hasGoal=Number.isFinite(goal)&&goal>=0
     const labels=q.rows.map(r=>r.rate==null?'Chưa kiểm':!hasGoal?'Đã kiểm':r.rate>goal?'Vượt ngưỡng':'Trong ngưỡng')
     if(hasGoal){
      const over=labels.filter(label=>label==='Vượt ngưỡng').length
      const note=add(output,'p','Kế hoạch OQC trên trình duyệt tháng '+day.slice(0,7)+' ≤ '+format(goal,'%')+' · '+over+' line vượt ngưỡng · '+labels.filter(label=>label==='Chưa kiểm').length+' line chưa kiểm')
      note.className=over?'opsLiveWarning':'sub'
     }
     details('OQC theo line',['Line','SL kiểm','SL lỗi','OQC (%)','Trạng thái'],q.rows.map((r,i)=>[r.line,format(r.inspected),format(r.defective),format(r.rate),labels[i]]),q.rows.map(r=>r.line),labels,'Trạng thái kiểm',q.rows)
    }
   }else if(report==='pending'){
    if(data.start!==day.slice(0,8)+'01'||data.codes.some(r=>!Number.isFinite(r.remaining)||!Number.isFinite(r.qty)))throw Error('Invalid loss detail')
    if(data.currency!=='USD'||!Array.isArray(data.codes)||!data.totals)throw Error('Invalid pending report')
    const keys=['current','opening','issued','saving','adjust','offset']
    if(!keys.every(k=>Number.isFinite(data.totals[k])))throw Error('Invalid amounts')
    status.textContent='NextERP · '+data.start+' → '+day+' · USD'
    if(data.currencyConfirmed!==true){
     const note=add(output,'p','NextERP chưa xác nhận đơn vị tiền tệ. USD là giả định cần đối chiếu trước khi sử dụng số liệu.')
     note.className='opsLiveWarning'
     note.setAttribute('role','alert')
    }
    cards(keys.map((k,i)=>[['Pending Loss hiện tại','Đầu kỳ','Phát sinh','Saving','Điều chỉnh','Offset'][i],data.totals[k],'USD']))
    if(data.warning){const warning=add(output,'p',data.warning);warning.className='opsLiveWarning';warning.setAttribute('role','alert')}
    add(output,'p','Số tiền USD được hiển thị riêng, không cộng với dữ liệu EA nhập trên trình duyệt.')
    add(output,'p','Hiện tại = Đầu kỳ + Phát sinh − Saving − Offset + Điều chỉnh.')
    const top=data.codes.filter(r=>Number.isFinite(r.remaining)&&r.remaining>0).sort((a,b)=>b.remaining-a.remaining).slice(0,6)
    const topPanel=panel('Mã có giá trị tồn cao nhất','Tối đa 6 mã · USD · Không quy đổi sang số lượng')
    if(top.length)bars(topPanel,top.map(r=>[r.code+' · '+r.name,r.remaining]),'USD')
    else empty(topPanel,'Không có mã có giá trị tồn dương','Các giá trị 0 hoặc âm vẫn được giữ trong bảng chi tiết.')
    if(data.trend?.length){
     const trend=panel('Diễn biến Pending Loss','Các kỳ do NextERP trả về; dấu — khi chưa có giá trị tồn.')
     table(trend,['Từ ngày','Đến ngày','Phát sinh (USD)','Tồn (USD)'],data.trend.map(r=>[r.from,r.to,format(r.issued),format(r.current)]))
    }
    if(data.codes.length)details('Đối chiếu theo mã',['Mã','Tên','Loại','Model','Còn lại (USD)','Số lượng còn lại'],data.codes.map(r=>[r.code,r.name,r.kind,r.models,format(r.remaining),format(r.qty)]),data.codes.map(r=>[r.code,r.name,r.models].join(' ')),data.codes.map(r=>r.kind),'Loại vật tư',data.codes)
    else empty(panel('Đối chiếu theo mã'),'Không có mã trong báo cáo.','Chọn ngày khác để đối chiếu; hệ thống không tạo dữ liệu thay thế.')
   }else{
    if(!Array.isArray(data.rows)||!['working','off','active'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)||data.target!=null&&(!Number.isFinite(data.target)||data.target<0)||data.attendance!=null&&(!Number.isFinite(data.attendance)||data.attendance<0||data.attendance>100))throw Error('Invalid manpower report')
    const total=key=>data.rows.reduce((sum,row)=>{
     if(!Number.isSafeInteger(row[key])||row[key]<0)throw Error('Invalid headcount')
     return sum+row[key]
    },0)
    if(total('working')!==data.working||total('off')!==data.off||data.active!==data.working+data.off)throw Error('Inconsistent snapshot')
    const attendance=data.active?100*data.working/data.active:null
    if(attendance===null?data.attendance!=null:data.attendance==null||Math.abs(attendance-data.attendance)>0.005)throw Error('Inconsistent attendance')
    status.textContent='NextERP · Snapshot '+day
    cards([['Có mặt',data.working,'người'],['Nghỉ',data.off,'người'],['Active',data.active,'người'],['Định biên',data.target,''],['Tỷ lệ có mặt',data.attendance,'%']])
    if(data.warning){const warning=add(output,'p',data.warning);warning.className='opsLiveWarning';warning.setAttribute('role','alert')}
    if(data.target==null&&!data.warning)add(output,'p','Chưa có định biên hợp lệ; không tính thiếu hụt.')
    const departments=new Map()
    for(const row of data.rows)departments.set(row.department,(departments.get(row.department)||0)+row.working)
    const distribution=panel('Có mặt theo bộ phận','Tổng số người có mặt trong các ca của snapshot · Không phải định biên')
    const grouped=[...departments].sort((a,b)=>b[1]-a[1])
    if(grouped.length)bars(distribution,grouped,'người');else empty(distribution,'Không có dòng nhân lực trong snapshot.','Thử một ngày đã có dữ liệu trên NextERP.')
    if(data.rows.length)details('Nhân lực chi tiết',['Bộ phận','Loại lao động','Ca','Có mặt','Nghỉ'],data.rows.map(r=>[r.department,r.type,r.shift,format(r.working),format(r.off)]),data.rows.map(r=>[r.department,r.type].join(' ')),data.rows.map(r=>r.shift),'Ca làm việc',data.rows)
   }
   root.setAttribute('data-state','ready')
  }catch(error){
   if(id!==revision||!root.isConnected)return
   output.replaceChildren();root.setAttribute('data-state','error');status.textContent='Không tải được báo cáo NextERP. Kiểm tra quyền truy cập và thử lại; dữ liệu nhập trên trình duyệt không bị thay đổi.'
   if(error?.status===401||error?.status===403){
    status.textContent=error.status===401?'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.':'Truy cập báo cáo bị từ chối. Kiểm tra tài khoản được duyệt và địa chỉ dashboard.'
    return
   }
   if(report==='quality'&&error?.status===501){
    status.textContent='Chưa cấu hình nguồn OQC trên NextERP.'
    return
   }
   empty(output,'Báo cáo chưa sẵn sàng','Bấm Cập nhật để thử lại, hoặc chuyển về Nhập trên trình duyệt để xem dữ liệu đã lưu.')
  }finally{if(id===revision&&root.isConnected){refresh.disabled=false;output.setAttribute('aria-busy','false')}}
 }
 form.onsubmit=e=>{e.preventDefault();load()}
 date.onchange=()=>{revision++;output.replaceChildren();root.setAttribute('data-state','idle');output.setAttribute('aria-busy','false');refresh.disabled=false;status.textContent=date.validity.valid?'Bấm Cập nhật để tải ngày đã chọn.':'Chọn ngày hợp lệ trong khoảng '+date.min+' đến '+date.max+'.'}
 load()
}
