import {renderPanels} from './operations-panels.mjs'
import {qualityPayload} from '../supabase/functions/production/operations.mjs'
// ERP-only view. Monetary amounts and quantities stay in separate series.
export function mountOperationsLive(root, report, read, initialDate, options={}) {
 const doc=root.ownerDocument
 const add=(parent,tag,value)=>{const el=doc.createElement(tag);if(value!=null)el.textContent=String(value);parent.append(el);return el}
 root.className='operationsLive'
 const form=add(root,'form');form.className='row opsLiveToolbar'
 const heading=add(form,'div');add(heading,'b',report==='quality'?'Chất lượng OQC theo line':report==='pending'?'Theo dõi giá trị Pending Loss':'Ảnh chụp nhân lực theo ngày')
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
  items.forEach(([label,value,unit,note])=>{const card=add(cards,'article');add(card,'b',label);add(card,'strong',format(value,unit)).setAttribute('style','color:#fff');if(note)add(card,'small',note)})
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
 async function load(){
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
  output.replaceChildren();status.textContent='Đang tải NextERP…';root.setAttribute('data-state','loading');output.setAttribute('aria-busy','true');refresh.disabled=true
  try{
   const result=await read(day,true,{report})
   if(id!==revision||!root.isConnected)return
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
    const history=[]
    let cursor=day,previous=null
    for(let i=0;i<31&&cursor.slice(0,7)===day.slice(0,7);i++){
     const q=cursor===day?data:(await read(cursor,true,{report}).catch(()=>null))?.quality
     if(id!==revision||!root.isConnected)return
     if(q?.output>0){
      history.push({date:cursor,total:q.rate,A:q.teams?.find(r=>r.label==='A')?.rate??null,C:q.teams?.find(r=>r.label==='C')?.rate??null})
      if(cursor<day&&!previous)previous={date:cursor,rate:q.rate}
     }
     cursor=new Date(Date.parse(cursor)-86400000).toISOString().slice(0,10)
    }
    if(!previous&&data.previousRate==null){
     for(let i=0;i<31;i++){
      const q=(await read(cursor,true,{report}).catch(()=>null))?.quality
      if(id!==revision||!root.isConnected)return
      if(q?.output>0){previous={date:cursor,rate:q.rate};break}
      cursor=new Date(Date.parse(cursor)-86400000).toISOString().slice(0,10)
     }
    }
    data={...data,previousRate:previous?.rate??data.previousRate,shiftHistory:history.reverse()}
    status.textContent=previous?'So sánh ngày '+previous.date:'Tất cả ca'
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
    const previousDay=new Date(Date.parse(day)-86400000).toISOString().slice(0,10)
    const lastMonth=new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7)-1,0))
    lastMonth.setUTCDate(Math.min(+day.slice(-2),lastMonth.getUTCDate()))
    const previousMonth=lastMonth.toISOString().slice(0,10)
    const [yesterday,priorMonth]=await Promise.all([read(previousDay,true,{report}).catch(()=>null),read(previousMonth,true,{report}).catch(()=>null)])
    if(id!==revision||!root.isConnected)return
    const old=yesterday?.date===previousDay?yesterday.pending:null
    const prior=priorMonth?.date===previousMonth?priorMonth.pending:null
    const compare=(value,previous,label)=>Number.isFinite(value)&&Number.isFinite(previous)?(value-previous>=0?'▲ ':'▼ ')+format(Math.abs(value-previous),'USD')+' · '+label:null
    status.textContent=data.start+' → '+day+' · '+unit
    if(data.ea)cards([['Pending Loss hiện tại',data.ea.current,'EA'],['Forecast cuối tháng',data.ea.forecast,'EA'],['Loss phát sinh',data.ea.issued,'EA'],['Giảm Loss',data.ea.reduced,'EA'],['Pending Loss đầu kỳ',data.ea.opening,'EA']])
    const positiveValue=data.codes.filter(r=>r.qty>0).reduce((sum,r)=>sum+r.remaining,0)
    const priorPositive=prior?.codes?.reduce((sum,r)=>sum+(r.qty>0?r.remaining:0),0)
    cards([['Pending Loss hiện tại',data.totals.current,unit,compare(data.totals.current,old?.totals?.current,'so với cuối ngày trước')],['Đầu kỳ',data.totals.opening,unit,compare(data.totals.opening,prior?.totals?.opening,'so với đầu kỳ trước')],['Phát sinh',data.totals.issued,unit,compare(data.totals.issued,prior?.totals?.issued,'so với cùng ngày tháng trước')],['Saving',data.totals.saving,unit,compare(data.totals.saving,prior?.totals?.saving,'so với cùng ngày tháng trước')],[day===currentDay()?'Loss phát sinh hôm nay':'Loss phát sinh ngày chọn',data.dailyIssued??null,unit,compare(data.dailyIssued,old?.dailyIssued,'so với cả ngày trước')],['Tổng giá trị code dương',positiveValue,unit,compare(positiveValue,priorPositive,'so với cùng ngày tháng trước')]])
    add(output,'p','Tổng giá trị code dương là tổng giá trị USD của các mã có số lượng tồn lớn hơn 0. Chưa có dữ liệu theo thời điểm để so sánh Loss với hôm trước.').className='sub'
    if(data.warning){const warning=add(output,'p',data.warning);warning.className='opsLiveWarning';warning.setAttribute('role','alert')}
    add(output,'p','Giá trị tiền và số lượng EA được hiển thị riêng.')
    add(output,'p','Hiện tại = Đầu kỳ + Phát sinh − Saving − Offset + Điều chỉnh.')
    const topGrid=add(output,'div');topGrid.className='pendingTopGrid'
    const top=data.codes.filter(r=>Number.isFinite(r.remaining)&&r.remaining>0).sort((a,b)=>b.remaining-a.remaining).slice(0,10)
    const topPanel=panel('Top 10 mã Pending Loss cao nhất','Theo giá trị còn lại · USD',topGrid)
    if(top.length)bars(topPanel,top.map(r=>[r.code,r.remaining]),unit)
    else empty(topPanel,'Không có mã có giá trị tồn dương','Các giá trị 0 hoặc âm vẫn được giữ trong bảng chi tiết.')
    const positive=data.codes.filter(r=>r.qty>0).sort((a,b)=>b.qty-a.qty).slice(0,10)
    const topCodes=panel('Top 10 mã tồn dương','Theo số lượng còn lại',topGrid)
    const priorCodes=new Map((prior?.codes||[]).map(r=>[r.code,r]))
    if(positive.length)bars(topCodes,positive.map(r=>{const p=priorCodes.get(r.code);return [r.code+(p?' · '+(r.qty-p.qty>=0?'▲ ':'▼ ')+format(Math.abs(r.qty-p.qty),r.unit)+' so với tháng trước':''),r.qty]}),'')
    else empty(topCodes,'Không có mã tồn dương','Không có số lượng còn lại lớn hơn 0 trong báo cáo.')
    const byDate=new Map([...(old?.series||[]),...(data.series||[])].map(r=>[r.date,r]))
    const last7=Array.from({length:7},(_,i)=>new Date(Date.parse(day)-(6-i)*86400000).toISOString().slice(0,10))
    const daily=panel('Loss phát sinh · 7 ngày gần nhất','Giá trị phát sinh từng ngày · USD; — là chưa có dữ liệu.')
    bars(daily,last7.map(d=>[d.slice(8)+'/'+d.slice(5,7),byDate.get(d)?.issued??null]),unit)
    const cumulative=panel('Xu hướng Pending Loss lũy kế theo ngày','Số dư cuối mỗi ngày trong kỳ báo cáo · USD')
    const history=(data.series||[]).filter(r=>r.current!=null).sort((a,b)=>a.date.localeCompare(b.date))
    if(history.length){
     const width=Math.max(900,history.length*90),wrap=add(cumulative,'div');wrap.style.overflowX='auto'
     const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 '+width+' 240');svg.setAttribute('role','img');svg.setAttribute('aria-label','Số dư Pending Loss theo ngày');svg.style.cssText='width:100%;min-width:'+width+'px;height:240px'
     const values=history.map(r=>r.current),min=Math.min(0,...values),max=Math.max(1,...values),range=max-min
     const points=history.map((r,i)=>({x:50+i*(width-100)/Math.max(1,history.length-1),y:190-(r.current-min)*130/range,r}))
     const line=doc.createElementNS(svg.namespaceURI,'polyline');line.setAttribute('points',points.map(p=>p.x+','+p.y).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','#159e97');line.setAttribute('stroke-width','3');svg.append(line)
     for(const p of points){const dot=doc.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);dot.setAttribute('r','4');dot.setAttribute('fill','#164eaa');const title=doc.createElementNS(svg.namespaceURI,'title');title.textContent=p.r.date+' · '+format(p.r.current,unit);dot.append(title);svg.append(dot);for(const [y,label] of [[p.y-12,format(p.r.current)],[220,p.r.date.slice(8)+'/'+p.r.date.slice(5,7)]]){const text=doc.createElementNS(svg.namespaceURI,'text');text.setAttribute('x',p.x);text.setAttribute('y',y);text.setAttribute('text-anchor','middle');text.setAttribute('font-size','12');text.setAttribute('fill','#284564');text.textContent=label;svg.append(text)}}
     wrap.append(svg)
    }
    else empty(cumulative,'Chưa có số dư theo ngày','Cần dữ liệu series từ NextERP.')
    const weeklyGrid=add(output,'div');weeklyGrid.className='pendingTopGrid'
    const weekly=panel('Top 10 mã Loss phát sinh trong tuần','Giá trị phát sinh theo mã · USD',weeklyGrid)
    empty(weekly,'Chưa có dữ liệu phát sinh theo mã và tuần','Cần đối chiếu nguồn chi tiết từ NextERP.')
    const consecutive=panel('Top 10 mã phát sinh trên 2.000 USD trong 2 tuần liên tiếp','Mỗi tuần phát sinh trên 2.000 USD',weeklyGrid)
    empty(consecutive,'Chưa có dữ liệu đối chiếu hai tuần','Cần giá trị phát sinh theo mã cho từng tuần.')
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
    cards([['Working hiện tại',data.working,'người'],['Active hiện tại',data.active,'người'],['Tỷ lệ đi làm tổng',data.attendance,'%'],['Nghỉ',data.off,'người'],['Định biên',data.target,''],['Thiếu định biên',data.target==null?null:Math.max(0,data.target-data.working),'người']])
    if(data.warning){const warning=add(output,'p',data.warning);warning.className='opsLiveWarning';warning.setAttribute('role','alert')}
    if(data.target==null&&!data.warning)add(output,'p','Chưa có định biên hợp lệ; không tính thiếu hụt.')
    const departments=new Map()
    for(const row of data.rows)departments.set(row.department,(departments.get(row.department)||0)+row.working)
    const distribution=panel('Có mặt theo bộ phận','Tổng số người có mặt trong các ca của snapshot · Không phải định biên')
    const grouped=[...departments].sort((a,b)=>b[1]-a[1])
    if(grouped.length)bars(distribution,grouped,'người');else empty(distribution,'Không có dòng nhân lực trong snapshot.','Thử một ngày đã có dữ liệu trên NextERP.')
    if(data.rows.length)details('Nhân lực chi tiết',['Bộ phận','Loại lao động','Ca','Có mặt','Nghỉ'],data.rows.map(r=>[r.department,r.type,r.shift,format(r.working),format(r.off)]),data.rows.map(r=>[r.department,r.type].join(' ')),data.rows.map(r=>r.shift),'Ca làm việc',data.rows)
   }
   renderPanels(report,data,day,{add,panel,bars,table,format,output})
   const detail=output.querySelector?.('.opsDetails')
   if(detail)output.append(detail)
   root.setAttribute('data-state','ready')
   const time=new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})
   freshness.textContent='Đã tải lúc '+time+' (VN)'+(followToday?' · Tự cập nhật 5 phút khi không lọc':'')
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
 form.onsubmit=e=>{e.preventDefault();load()}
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
  if(date.value===today&&now-lastRequest<300000)return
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
