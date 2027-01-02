import {trendDays,movementWindow} from './trend-days.mjs'
export async function renderHR(root,data,day,read,valid,ui){
 const {add,panel,format}=ui
 if(!window.Chart)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./chart.js';s.onload=resolve;s.onerror=reject;document.head.append(s)})
 if(!valid())return
 const grid=add(root,'div');grid.className='hrGrid'
 const colors=['#164eaa','#008561','#df7928','#8055c7']
 Chart.defaults.font.family=getComputedStyle(root).fontFamily
 Chart.defaults.color='#546c88'
 const chart=(title,type,labels,sets,extra={})=>{
  const el=panel(title,'',grid),wrap=add(el,'div');wrap.className='hrPlot'
  if(extra.headcounts){
   const scroll=add(el,'div')
   scroll.className='scroll'
   scroll.append(wrap)
   wrap.style.minWidth=(labels.length*34+55)+'px'
   wrap.style.height='320px'
   requestAnimationFrame(()=>{scroll.scrollLeft=scroll.scrollWidth})
  }
  const canvas=add(wrap,'canvas')
  const instance=new Chart(canvas,{type,data:{labels,datasets:sets.map((s,i)=>({backgroundColor:colors[i%4],borderColor:colors[i%4],borderWidth:type==='doughnut'?0:2,borderRadius:4,...s}))},plugins:[{id:'hrFigures',afterDraw(c){
 const ctx=c.ctx;ctx.save();ctx.textAlign='center';ctx.fillStyle='#16364b'
 if(extra.headcounts){
  ctx.font='bold 12px Arial'
  c.data.labels.forEach((_,i)=>{
   let total=0,x
   c.data.datasets.forEach((ds,k)=>{
    const value=ds.data[i]
    if(!c.isDatasetVisible(k)||!Number.isFinite(value))return
    const bar=c.getDatasetMeta(k).data[i]
    x=bar.x
    total+=value
    if(value>0&&Math.abs(bar.base-bar.y)>=14){
     ctx.fillStyle=k<2?'white':'#142943'
     ctx.fillText(format(value),x,(bar.base+bar.y)/2+4,bar.width-3)
    }
   })
   if(x!=null&&total>0){
    ctx.fillStyle='#18364a'
    ctx.fillText(format(total),x,c.scales.y.getPixelForValue(total)-6,c.chartArea.width/c.data.labels.length-3)
   }
  })
 }
 if(type==='doughnut'&&c.chartArea){
 const {left,right,top,bottom}=c.chartArea,x=(left+right)/2,y=(top+bottom)/2
 ctx.font='bold 23px '+Chart.defaults.font.family;ctx.fillText(c.options.hrCenter||'',x,y)
 ctx.font='12px '+Chart.defaults.font.family;ctx.fillText('Working '+format(data.working),x,y+23)
 c.getDatasetMeta(0).data.forEach((arc,i)=>{const v=c.data.datasets[0].data[i];if(!v)return;const p=arc.tooltipPosition();ctx.font='bold 13px '+Chart.defaults.font.family;ctx.fillStyle='white';ctx.fillText(format(v),p.x,p.y)})
 }
 if(c.options.indexAxis==='y'){ctx.font='12px '+Chart.defaults.font.family;c.data.datasets.forEach((ds,k)=>c.getDatasetMeta(k).data.forEach((bar,i)=>{const v=ds.data[i];if(v==null)return;ctx.fillStyle='#16364b';ctx.textAlign=v<0?'right':'left';ctx.fillText(format(Math.abs(v)),bar.x+(v<0?-5:5),bar.y+4)}))}
 ctx.restore()
 }}],options:{animation:false,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,pointStyle:'circle',boxWidth:8}}},scales:type==='doughnut'?{}:{y:{beginAtZero:true}},...extra}})
  if(extra.headcounts){
   const legend=add(el,'div')
   legend.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;margin-top:8px'
   instance.data.datasets.forEach((ds,k)=>{
    const button=add(legend,'button')
    button.type='button'
    button.style.cssText='background:none;border:none;padding:4px 0;font-size:12px;color:#405574'
    const dot=add(button,'span')
    dot.style.cssText='display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px;background:'+ds.backgroundColor
    button.append(ds.label)
    button.setAttribute('aria-pressed','true')
    button.onclick=()=>{
     const visible=!instance.isDatasetVisible(k)
     instance.setDatasetVisibility(k,visible)
     instance.update()
     button.setAttribute('aria-pressed',String(visible))
     button.style.textDecoration=visible?'none':'line-through'
    }
   })
  }
  return {el,instance}
 }
 const ring=chart('Đi làm và nghỉ · Active '+format(data.active),'doughnut',['Working','Nghỉ'],[{data:[data.working,data.off],backgroundColor:['#008561','#d95551']}],{hrCenter:format(data.attendance,'%')})

 const gap=data.target==null?null:data.target-data.working
 const plan=chart('Working và tiêu chuẩn · '+format(data.target),'doughnut',['Working trong tiêu chuẩn','Thiếu'],[{data:data.target==null?[]:[Math.min(data.working,data.target),Math.max(0,gap)],backgroundColor:['#164eaa','#df7928']}],{hrCenter:data.target==null?'—':(gap>=0?'Thiếu ':'Vượt ')+format(Math.abs(gap))})
 const loading=panel('Đang tải lịch sử nhân sự','',grid)
 let history=[]
 const days=trendDays(day),dates=[...days].reverse()
 let cursor=0
 async function worker(){
  while(cursor<dates.length){
   const d=dates[cursor++]
   const r=d===day?data:(await read(d,false,{report:'manpower'}).catch(()=>null))?.manpower
   if(!valid())return
   history.push({date:d,data:r})
  }
 }
 await Promise.all(Array.from({length:Math.min(4,dates.length)},worker))
 if(!valid())return
 history.sort((a,b)=>a.date.localeCompare(b.date))
 loading.remove()
 const events=movementWindow(days,history.map(h=>h.data?.movement))
 const labels=history.map(r=>r.date.slice(8)+'/'+r.date.slice(5,7))
 const group=type=>{
  const k=String(type).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'')
  return /^(ct|chinhthuc|official|permanent)$/.test(k)?0:/^(hn|sv|huongnghiep|sinhvien|student)/.test(k)?1:/^(tvnh|thoivunganhan|shortterm)/.test(k)?3:2
 }
 const staff=[
  ['Chính thức',0,'#327fa5'],['Thời vụ dài hạn',2,'#288773'],
  ['Thời vụ ngắn hạn',3,'#e39a39'],['Hướng nghiệp (SV)',1,'#9c8aca']
 ]
 const values=history.map(h=>{
  if(!h.data)return null
  const totals=[0,0,0,0]
  for(const r of h.data.structure||h.data.rows)totals[group(r.type)]+=r.active??r.working+r.off
  return totals
 })
 chart('Cơ cấu nhân sự theo thời gian','bar',labels,staff.map(([label,i,backgroundColor])=>({
  label,backgroundColor,borderWidth:0,categoryPercentage:.92,barPercentage:.93,
  data:values.map(v=>v?.[i]??null),stack:'active'
 })),{headcounts:true,plugins:{legend:{display:false}},layout:{padding:{top:20}},interaction:{mode:'index',intersect:false},
  scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true}}})
 function attendanceChart(title,groups,match){
  const result=chart(title,'line',labels,groups.map((label,i)=>({label,borderColor:colors[i%4],borderDash:[[],[7,4],[2,4]][i%3],pointRadius:3,spanGaps:false,data:history.map(h=>{
   if(!h.data)return null
   const rows=h.data.rows.filter(r=>match(r,label))
   const active=rows.reduce((n,r)=>n+r.working+r.off,0)
   return active?100*rows.reduce((n,r)=>n+r.working,0)/active:null
  })})))
  const scale=add(result.el,'button','Xem đủ 0–100%');scale.type='button'
  const note=add(result.el,'small','');let full=false
  function update(){
   const values=result.instance.data.datasets.flatMap(r=>r.data).filter(Number.isFinite)
   let min=full||!values.length?0:Math.max(0,Math.floor((Math.min(...values)-3)/5)*5)
   let max=full||!values.length?100:Math.min(100,Math.ceil((Math.max(...values)+3)/5)*5)
   if(max-min<10)min=Math.max(0,max-10)
   result.instance.options.scales.y={min,max,ticks:{callback:v=>v+'%'}}
   note.textContent='Trục tỷ lệ '+min+'–'+max+'%'
   scale.textContent=full?'Phóng vùng dữ liệu':'Xem đủ 0–100%'
   result.instance.update()
  }
  scale.onclick=()=>{full=!full;update()};update()
 }
 attendanceChart('Tỷ lệ đi làm Total theo ngày',['Total'],()=>true)
 attendanceChart('Tỷ lệ đi làm theo nhóm',['Chính thức','Hướng nghiệp','Thời vụ'],(r,label)=>{
  const i=group(r.type);return (i===0?'Chính thức':i===1?'Hướng nghiệp':'Thời vụ')===label
 })
 const heat=panel('Heatmap tỷ lệ đi làm theo bộ phận','Xanh ≥95% · Vàng 90–95% · Đỏ <90%',grid),scroll=add(heat,'div');scroll.className='scroll hrHeatScroll'
 const table=add(scroll,'table'),head=add(table,'tr');add(head,'th','Bộ phận');labels.forEach(l=>add(head,'th',l))
 const departments=[...new Set(history.flatMap(h=>(h.data?.allRows||h.data?.rows||[]).map(r=>r.department)))]
 for(const department of [...departments,'TOTAL']){
  const tr=add(table,'tr');add(tr,'th',department)
  for(const h of history){
   const rows=(h.data?.allRows||h.data?.rows||[]).filter(r=>department==='TOTAL'||r.department===department),active=rows.reduce((n,r)=>n+r.working+r.off,0),rate=active?100*rows.reduce((n,r)=>n+r.working,0)/active:null
   const td=add(tr,'td',format(rate,'%'))
   if(rate!=null)td.style.background=rate>=95?'#83c9ac':rate>=90?'#f2d38b':'#e89590'
  }
 }
 requestAnimationFrame(()=>{scroll.scrollLeft=scroll.scrollWidth})
 const movement=chart('Vào mới và nghỉ việc · Chính thức','bar',[],[
  {label:'Vào mới',data:[],backgroundColor:'#008561'},{label:'Nghỉ việc',data:[],backgroundColor:'#d95551'}
 ],{indexAxis:'y',scales:{x:{stacked:true,ticks:{callback:v=>format(Math.abs(v))}},y:{stacked:true,grid:{display:false}}},layout:{padding:{left:26,right:26}}})
 const period=add(movement.el,'select');period.ariaLabel='Kỳ biến động nhân viên chính thức'
 for(const [value,label] of [['day','Ngày'],['week','Tuần'],['month','Tháng']])add(period,'option',label).value=value
 period.value='week'
 period.onchange=()=>{
  const buckets=new Map(),source={start:days[0],end:day}
  for(const {date:d,joined,left} of events){
   let key=d
   if(period.value==='month')key=d.slice(0,7)
   if(period.value==='week'){const dt=new Date(d);dt.setUTCDate(dt.getUTCDate()-(dt.getUTCDay()+6)%7);key=dt.toISOString().slice(0,10)}
   const row=buckets.get(key)||{joined:0,left:0}
   if(joined==null||row.joined==null)buckets.set(key,{joined:null,left:null})
   else buckets.set(key,{joined:row.joined+joined,left:row.left+left})
  }
  movement.instance.data.labels=[...buckets.keys()].map(key=>{
   if(period.value!=='week')return key
   const end=new Date(Date.parse(key)+6*86400000).toISOString().slice(0,10)
   const from=key<source.start?source.start:key,to=end>source.end?source.end:end
   return from.slice(8)+'/'+from.slice(5,7)+'–'+to.slice(8)+'/'+to.slice(5,7)
  })
  movement.instance.data.datasets[0].data=[...buckets.values()].map(r=>r.joined)
  movement.instance.data.datasets[1].data=[...buckets.values()].map(r=>r.left==null?null:-r.left)
  movement.el.querySelector('.hrPlot').style.height=Math.max(230,buckets.size*42)+'px'
  movement.instance.update()
 }
 period.onchange()
 add(movement.el,'p',events.some(r=>r.joined!=null)?'Mỗi thanh là tổng của kỳ đã chọn, không phải riêng ngày đầu tuần. Vào mới theo ngày gia nhập · Nghỉ theo Relieving Date, trạng thái Left. Kỳ đầu/cuối chỉ gồm ngày trong phạm vi '+days[0]+' → '+day+'. Kỳ thiếu dữ liệu để trống.':'Chưa đọc được dữ liệu Employee. Kiểm tra quyền đọc và cấu hình nguồn.')
 const staffing=data.staffing?.filter(r=>r.date===day)||[]
 chart('Tiêu chuẩn và thực tế theo phòng ban','bar',staffing.map(r=>r.department),[{label:'Tiêu chuẩn',data:staffing.map(r=>r.target)},{label:'Working',data:staffing.map(r=>r.working)}])
 if(!staffing.length)add(grid,'p','Chưa có định biên theo phòng ban ngày '+day+'.')
}
