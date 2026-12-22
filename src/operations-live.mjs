import {previousPlannedDay} from './comparison.mjs'
import {renderLoss} from './loss-panels.mjs'
import {renderHR} from './hr-panels.mjs'
import {renderPanels} from './operations-panels.mjs'
import {qualityPayload} from '../supabase/functions/production/operations.mjs'
// ERP-only view. Monetary amounts and quantities stay in separate series.
export function mountOperationsLive(root, report, read, initialDate, options={}) {
 const doc=root.ownerDocument
 const add=(parent,tag,value)=>{const el=doc.createElement(tag);if(value!=null)el.textContent=String(value);parent.append(el);return el}
 root.className='operationsLive'
 const form=add(root,'form');form.className='row opsLiveToolbar'
 const heading=add(form,'div');add(heading,'b',report==='quality'?'Chất lượng OQC theo line':report==='pending'?'Theo dõi giá trị Pending Loss':'Tổng quan Nhân sự')
 const label=add(form,'label','Ngày báo cáo')
 const date=add(label,'input');date.type='date';date.required=true;date.value=initialDate;date.min='2020-01-01'
 const currentDay=()=>options.currentDay?.()||options.today
 let followToday=initialDate===currentDay(),lastRequest=0
 if(options.today)date.max=currentDay()
 const refresh=add(form,'button','Cập nhật');refresh.type='submit'
 if(options.today){
  const reset=add(form,'button','Hôm nay');reset.type='button'
  reset.onclick=()=>{date.max=date.value=currentDay();followToday=true;load()}
 }
 const status=add(root,'p');status.className='opsLiveStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite')
 const output=add(root,'div');output.className='opsLiveOutput'
 const freshness=add(form,'small')
 const format=(v,unit='')=>v==null?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:2})+(unit?' '+unit:'')
 const table=(parent,headers,rows)=>{
  const scroll=add(parent,'div');scroll.className='scroll'
  const table=add(scroll,'table'),head=add(table,'thead'),tr=add(head,'tr')
  headers.forEach(h=>add(tr,'th',h));const body=add(table,'tbody')
  rows.forEach(row=>{const tr=add(body,'tr');row.forEach(cell=>add(tr,'td',cell))})
 }
 const cards=items=>{
  const cards=add(output,'div');cards.className='cards'+(items.length===6?' sixMetrics':'')
  items.forEach(([label,value,unit,note])=>{const card=add(cards,'article');add(card,'b',label);add(card,'strong',(report==='pending'&&value!=null?Math.round(value).toLocaleString('vi-VN')+(unit?' '+unit:''):format(value,unit))).setAttribute('style','color:#fff');if(note)add(card,'small',note)})
 }
 const panel=(title,note,parent=output)=>{const el=add(parent,'article');el.className='opsLivePanel';add(el,'h2',title);if(note)add(el,'p',note).className='sub';return el}
 const empty=(parent,title,note)=>{const el=add(parent,'div');el.className='opsLiveEmpty';add(el,'b',title);if(note)add(el,'p',note)}
 const bars=(parent,rows,unit,goal=null)=>{
  const max=rows.reduce((value,r)=>Math.max(value,r[1]),1)
  rows.forEach(([name,value])=>{
   const el=add(parent,'div');el.className='opsLiveBar'
   const label=add(el,'div');add(label,'span',name);add(label,'b',format(value,unit))
   const track=add(el,'div');track.className='opsLiveTrack'
   add(track,'span').setAttribute('style','width:'+Math.min(100,100*value/max)+'%'+(goal!=null&&value>goal?';background:#cf5141':''))
  })
 }
 const details=(title,headers,rows,searchValues,filterValues,filterLabel,records,moneyUnit='')=>{
  const el=panel(title),tools=add(el,'div');tools.className='opsLiveFilters';el.className+=' opsDetails'
  const label=add(tools,'label','Tìm kiếm');const search=add(label,'input');search.type='search';search.placeholder=report==='quality'?'Line, model hoặc ca…':report==='pending'?'Mã, tên hoặc model…':'Bộ phận hoặc loại lao động…';search.setAttribute('aria-label','Tìm trong báo cáo')
  const filterLabelEl=add(tools,'label',filterLabel),filter=add(filterLabelEl,'select');filter.setAttribute('aria-label',filterLabel)
  const all=add(filter,'option','Tất cả');all.value=''
  const values=[...new Set(filterValues)].sort((a,b)=>a.localeCompare(b,'vi'))
  values.forEach(value=>{add(filter,'option',value).value=value})
  const metric=report==='quality'?'OQC':report==='pending'?'Tồn '+moneyUnit:'Có mặt'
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
    return 'Tồn theo mã '+format(Number.isFinite(amount)?amount:null,moneyUnit)
   }
   if(report==='quality'){
    if(records[0]?.output!=null){
     const n=sum('output'),ng=sum('ng')
     return 'Output '+format(n,'EA')+' · Lượt lỗi '+format(ng)+' · OQC '+format(n?100*ng/n:null,'%')+' · Scrap '+format(sum('scrapCount'),'EA')
    }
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
   pager.hidden=pages<=1;pager.setAttribute('data-paged',String(page>0))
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
 async function load(force=false){
  if(!root.isConnected||!date.validity.valid)return
  const id=++revision,day=date.value
  if(options.available===false){
   root.setAttribute('data-state','error')
   status.textContent='Máy chủ chưa bật báo cáo '+({quality:'Chất lượng',pending:'Pending Loss',manpower:'Nhân lực'})[report]+' từ NextERP.'
   output.replaceChildren()
   empty(output,'Chưa kết nối nguồn dữ liệu','Cần cập nhật dịch vụ báo cáo. Tải lại trang sau khi dịch vụ sẵn sàng.')
   refresh.disabled=true
   return
  }
  lastRequest=Date.now()
  freshness.textContent=''
  options.onDate?.(day)
  if(!['pending','quality'].includes(report))output.replaceChildren()
  status.textContent='Đang tải NextERP…';root.setAttribute('data-state','loading');output.setAttribute('aria-busy','true');refresh.disabled=true
  try{
   const started=performance.now()
   const result=await read(day,['pending','quality'].includes(report)?force:true,{report})
   const sourceMs=performance.now()-started
   if(id!==revision||!root.isConnected)return
   if(['pending','quality'].includes(report))output.replaceChildren()
   let qualityHistory=null
   let data=result?.[report]
   if(result?.date!==day||data?.date!==day)throw Error('Invalid report date')
   if(report==='quality'&&data.basis==='ng/output'){
    if(!Array.isArray(data.items)||!Array.isArray(data.rows))throw Error('Invalid OQC report')
    for(const key of ['output','ng','scrapCount']){
     if(!Number.isSafeInteger(data[key])||data[key]<0||data.items.some(r=>!Number.isSafeInteger(r[key])||r[key]<0)||
        data.items.reduce((n,r)=>n+r[key],0)!==data[key])throw Error('Invalid OQC totals')
    }
    if(data.rate!==(data.output?100*data.ng/data.output:null))throw Error('Invalid OQC rate')
    data={...data,goal:window.oqcTarget?.(day)||3}
    const snapshots=new Map([[day,data]]),history=new Map((data.daily||[]).filter(r=>r.date>=day.slice(0,8)+'01'&&r.date<=day).map(r=>[r.date,{...r,total:r.rate,A:null,C:null}]))
    const addSnapshot=q=>{
     for(const row of q.daily||[])if(row.date>=day.slice(0,8)+'01'&&row.date<=day&&!snapshots.has(row.date))history.set(row.date,{...row,total:row.rate,A:null,C:null})
     if(q.date<=day)history.set(q.date,{date:q.date,total:q.rate,scrap:q.scrap,A:q.teams?.find(r=>r.label==='A')?.rate??null,C:q.teams?.find(r=>r.label==='C')?.rate??null})
    }
    addSnapshot(data)
    const updated=()=>({...data,shiftHistory:[...history.values()].sort((a,b)=>a.date.localeCompare(b.date)),daily:[...history.values()].map(r=>({...r,rate:r.total})).sort((a,b)=>a.date.localeCompare(b.date)),modelHistory:[...snapshots.values()].map(q=>({date:q.date,models:q.models||[]}))})
    data=updated()
    status.textContent='Tất cả ca · Đang bổ sung lịch sử tháng…'
    qualityHistory=async view=>{
     const valid=()=>id===revision&&root.isConnected
     const start=day.slice(0,8)+'01',monthEnd=new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7),0)).toISOString().slice(0,10),end=[monthEnd,currentDay()||day].sort()[0],queue=[];let d=end,cursor=0,failures=0
     while(d>=start){if(d!==day)queue.push(d);d=new Date(Date.parse(d)-86400000).toISOString().slice(0,10)}
     const requests=new Map([[day,Promise.resolve(data)]])
     function get(date){
      if(!requests.has(date))requests.set(date,read(date,false,{report}).then(r=>r?.date===date&&r.quality?.date===date?r.quality:null).catch(()=>null))
      return requests.get(date)
     }
     async function worker(){
      while(cursor<queue.length&&valid()){
       const date=queue[cursor++],q=await get(date)
       if(!valid())return
       if(q){snapshots.set(date,q);addSnapshot(q)}else failures++
       view?.updateQuality?.(updated())
      }
     }
     const comparison=previousPlannedDay(day,read).then(async previous=>{
      const q=previous?await get(previous):null
      if(!valid())return
      if(q){data={...data,previousRate:q.rate};const card=output.querySelectorAll?.('.cards')?.[1]?.querySelectorAll?.('article')?.[2]?.querySelector?.('strong');if(card)card.textContent=format(q.rate,'%');status.textContent='So sánh ngày '+q.date;view?.updateQuality?.(updated())}
     }).catch(()=>{})
     await Promise.all([worker(),worker(),comparison])
     if(valid()){view?.updateQuality?.({...updated(),historyComplete:true});status.textContent='Tất cả ca · Đã tải '+snapshots.size+'/'+(queue.length+1)+' ngày'+(failures?' · '+failures+' ngày chưa tải được':'')}
    }
    if(!data.items.length)empty(output,'Chưa có số liệu ngày chọn','Chọn ngày khác hoặc cập nhật sau.')
    else{
     cards([['Output',data.output,'EA'],['Lượt lỗi OQC',data.ng],['Tỷ lệ lỗi OQC',data.rate,'%'],['Scrap',data.scrapCount,'EA']])
     cards([['OQC lũy kế tháng',data.mtdRate,'%'],['Kế hoạch OQC',data.goal,'%'],['Ngày trước',data.previousRate,'%'],['Tỷ lệ Scrap',data.scrap,'%']])
     const over=data.rows.filter(r=>r.goal!=null&&r.rate!=null&&r.rate>r.goal).length
     const note=add(output,'p',format(data.matchedNg)+' / '+format(data.ng)+' lượt lỗi khớp sản lượng · '+over+' line vượt ngưỡng. OQC = tổng lượt lỗi / Output.')
     note.className=over||data.matchedNg!==data.ng?'opsLiveWarning':'sub'
     if(data.mtdRate==null)add(output,'small','Chưa đủ dữ liệu từ đầu tháng để tính OQC lũy kế.')

    }
   }else if(report==='quality'){
    const q=qualityPayload(data,day)
    if(data.previousRate==null&&options.available&&day>'2020-01-01'){
     const previous=new Date(Date.parse(day)-86400000).toISOString().slice(0,10)
     try{
      const prior=await read(previous,true,{report})
      if(prior?.date===previous){
       const yesterday=qualityPayload(prior.quality,previous)
       const lines=new Map(yesterday.rows.map(r=>[r.line,r.rate]))
       data={...data,previousRate:yesterday.rate,rows:q.rows.map(r=>({...r,previous:r.previous??lines.get(r.line)??null}))}
      }
     }catch{/* A missing comparison must not replace the selected snapshot. */}
     if(id!==revision||!root.isConnected)return
    }
    status.textContent=''
    cards([['OQC lũy kế',data.mtdRate,'%'],['Kế hoạch OQC',data.goal,'%'],['Ngày chọn',q.rate,'%'],['Ngày trước',data.previousRate,'%']])
    add(output,'p','Cùng kỳ tháng trước '+format(data.priorMtdRate,'%')+' · SL kiểm '+format(q.inspected)+' · SL lỗi '+format(q.defective))
    if(!q.rows.length){
     empty(output,'Chưa có dữ liệu OQC','Chọn ngày khác để đối chiếu.')
    }else{

     add(output,'p','OQC = tổng số sản phẩm lỗi / tổng số sản phẩm kiểm. Dấu — khi chưa có số kiểm.')
     const goal=data.goal
     const hasGoal=Number.isFinite(goal)&&goal>=0
     const labels=q.rows.map(r=>r.rate==null?'Chưa kiểm':!hasGoal?'Đã kiểm':r.rate>goal?'Vượt ngưỡng':'Trong ngưỡng')
     if(hasGoal){
      const over=labels.filter(label=>label==='Vượt ngưỡng').length
      const note=add(output,'p','Kế hoạch OQC NextERP tháng '+day.slice(0,7)+' ≤ '+format(goal,'%')+' · '+over+' line vượt ngưỡng · '+labels.filter(label=>label==='Chưa kiểm').length+' line chưa kiểm')
      note.className=over?'opsLiveWarning':'sub'
     }
     details('OQC theo line',['Line','SL kiểm','SL lỗi','OQC (%)','Trạng thái'],q.rows.map((r,i)=>[r.line,format(r.inspected),format(r.defective),format(r.rate),labels[i]]),q.rows.map(r=>r.line),labels,'Trạng thái kiểm',q.rows)
    }
   }else if(report==='pending'){
    if(data.start!==day.slice(0,8)+'01'||data.codes.some(r=>!Number.isFinite(r.remaining)||!Number.isFinite(r.qty)))throw Error('Invalid loss detail')
    if(data.currency!=='USD'||!Array.isArray(data.codes)||!data.totals)throw Error('Invalid pending report')
    const keys=['current','opening','issued','saving','adjust','offset']
    if(!keys.every(k=>Number.isFinite(data.totals[k])))throw Error('Invalid amounts')
    // The owner confirmed that this NextERP Pending Loss report is in USD.
    const unit='USD'
    let previousDay=null
    const lastMonth=new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7)-1,0))
    lastMonth.setUTCDate(Math.min(+day.slice(-2),lastMonth.getUTCDate()))
    const previousMonth=lastMonth.toISOString().slice(0,10)
    const old=null,prior=null
    const comparisons=Promise.all([
     previousPlannedDay(day,read).then(async d=>{previousDay=d;return d?(await read(d,false,{report}).catch(()=>null))?.pending:null}),
     read(previousMonth,false,{report}).then(r=>r?.pending).catch(()=>null)
    ])
    const compare=(value,previous,label)=>Number.isFinite(value)&&Number.isFinite(previous)?(value-previous>=0?'▲ ':'▼ ')+format(Math.abs(value-previous),'USD')+' · '+label:null
    status.textContent=data.start+' → '+day+' · '+unit
    if(data.ea)cards([['Pending Loss hiện tại',data.ea.current,'EA'],['Forecast cuối tháng',data.ea.forecast,'EA'],['Loss phát sinh',data.ea.issued,'EA'],['Giảm Loss',data.ea.reduced,'EA'],['Pending Loss đầu kỳ',data.ea.opening,'EA']])
    const positiveValue=data.codes.filter(r=>r.qty>0).reduce((sum,r)=>sum+r.remaining,0)
    const priorPositive=prior?.codes?.reduce((sum,r)=>sum+(r.qty>0?r.remaining:0),0)
    cards([['Pending Loss hiện tại',data.totals.current,unit,compare(data.totals.current,old?.totals?.current,'so với '+(previousDay||'ngày có kế hoạch gần nhất'))],['Đầu kỳ',data.totals.opening,unit,compare(data.totals.opening,prior?.totals?.opening,'so với đầu kỳ trước')],['Phát sinh',data.totals.issued,unit,compare(data.totals.issued,prior?.totals?.issued,'so với cùng ngày tháng trước')],['Saving',data.totals.saving,unit,compare(data.totals.saving,prior?.totals?.saving,'so với cùng ngày tháng trước')],[day===currentDay()?'Loss phát sinh hôm nay':'Loss phát sinh ngày chọn',data.dailyIssued??null,unit,compare(data.dailyIssued,old?.dailyIssued,'so với cả ngày trước')],['Giá trị Pending có số dư dương',positiveValue,unit,compare(positiveValue,priorPositive,'so với cùng ngày tháng trước')]])
    add(output,'p','Pending có số dư dương là chỉ số riêng, không phải số Dương hệ thống/kho tại tab Cuối kỳ.').className='sub'
    if(data.warning){const warning=add(output,'p',data.warning);warning.className='opsLiveWarning';warning.setAttribute('role','alert')}
    add(output,'p','Giá trị tiền và số lượng EA được hiển thị riêng.')
    add(output,'p','Hiện tại = Đầu kỳ + Phát sinh − Saving − Offset + Điều chỉnh.')
    const summaries=[...(output.querySelectorAll?.('.cards')||[])].at(-1)
    comparisons.then(([old,prior])=>{
     if(id!==revision||!root.isConnected)return
     const notes=[
      compare(data.totals.current,old?.totals?.current,'so với '+previousDay),
      compare(data.totals.opening,prior?.totals?.opening,'so với đầu kỳ trước'),
      compare(data.totals.issued,prior?.totals?.issued,'so với cùng ngày tháng trước'),
      compare(data.totals.saving,prior?.totals?.saving,'so với cùng ngày tháng trước'),
      compare(data.dailyIssued,old?.dailyIssued,'so với ngày '+previousDay)
     ]
     summaries?.querySelectorAll('article').forEach((card,i)=>{if(notes[i])add(card,'small',notes[i])})
    }).catch(()=>{})
    await renderLoss(output,data,day,read,()=>id===revision&&root.isConnected,{add,panel,format})

   }else{
    if(!Array.isArray(data.rows)||!['working','off','active'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)||data.target!=null&&(!Number.isFinite(data.target)||data.target<0)||data.attendance!=null&&(!Number.isFinite(data.attendance)||data.attendance<0||data.attendance>100))throw Error('Invalid manpower report')
    const total=key=>data.rows.reduce((sum,row)=>{
     if(!Number.isSafeInteger(row[key])||row[key]<0)throw Error('Invalid headcount')
     return sum+row[key]
    },0)
    if(total('working')!==data.working||total('off')!==data.off||data.active!==data.working+data.off)throw Error('Inconsistent snapshot')
    const attendance=data.active?100*data.working/data.active:null
    if(attendance===null?data.attendance!=null:data.attendance==null||Math.abs(attendance-data.attendance)>0.005)throw Error('Inconsistent attendance')
    status.textContent=data.scopeLabel||''
    if(data.warning)add(output,'p',data.warning)
    await renderHR(output,data,day,read,()=>id===revision&&root.isConnected,{add,panel,format})

   }
   if(report!=='manpower'&&report!=='pending'){
    const view=renderPanels(report,data,day,{add,panel,bars,table,format,output})
    if(qualityHistory)qualityHistory(view).catch(()=>{if(id===revision&&root.isConnected)status.textContent='Đã có dữ liệu ngày chọn; chưa tải đủ lịch sử tháng.'})
   }
   const detail=output.querySelector?.('.opsDetails')
   if(detail)output.append(detail)
   root.setAttribute('data-state','ready')
   const time=new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})
   freshness.textContent='Đã tải lúc '+time+' (VN)'+(followToday?' · Tự cập nhật 15 phút khi không lọc':'')+(report==='pending'?' · API/bộ nhớ đệm '+(sourceMs/1000).toFixed(1)+'s · Hiển thị '+((performance.now()-started-sourceMs)/1000).toFixed(1)+'s':'')
   options.onReady?.()
  }catch(error){
   if(id!==revision||!root.isConnected)return
   output.replaceChildren();root.setAttribute('data-state','error');status.textContent='Không tải được báo cáo NextERP. Kiểm tra quyền truy cập và thử lại.'
   if(error?.status===401||error?.status===403){
    status.textContent=error.status===401?'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.':'Truy cập báo cáo bị từ chối. Kiểm tra tài khoản được duyệt và địa chỉ dashboard.'
    return
   }
   if(report==='quality'&&error?.status===501){
    status.textContent='Chưa cấu hình nguồn OQC trên NextERP.'
    return
   }
   empty(output,'Báo cáo chưa sẵn sàng','Bấm Cập nhật để thử lại.')
  }finally{if(id===revision&&root.isConnected){refresh.disabled=false;output.setAttribute('aria-busy','false')}}
 }
 form.onsubmit=e=>{e.preventDefault();load(true)}
 date.onchange=()=>{
  revision++;output.replaceChildren();root.setAttribute('data-state','idle');output.setAttribute('aria-busy','false');refresh.disabled=false
  followToday=date.value===currentDay()
  if(date.validity.valid)load()
  else status.textContent='Chọn ngày hợp lệ trong khoảng '+date.min+' đến '+date.max+'.'
 }
 load()
 // One dashboard timer drives the current view. Detached views own no timers.
 return function poll(now=Date.now()){
  if(!root.isConnected||doc.hidden||options.available===false||!options.today)return
  const today=currentDay()
  date.max=today
  if(!followToday||refresh.disabled||!date.validity.valid)return
  if(date.value===today&&now-lastRequest<900000)return
  if(root.querySelector?.('input:focus,select:focus,.enlarged')||doc.fullscreenElement)return
  const filtering=output.querySelector?.('input[type=search]')?.value ||
   Array.from(output.querySelectorAll?.('select')||[]).some(el=>el.selectedIndex>0) ||
   output.querySelector?.('[data-paged=true]')
  if(filtering){
   freshness.textContent='Tạm dừng tự cập nhật khi lọc hoặc phân trang.'
   return
  }
  date.value=today
  return load()
 }
}
