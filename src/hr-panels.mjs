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
  const canvas=add(wrap,'canvas')
  const instance=new Chart(canvas,{type,data:{labels,datasets:sets.map((s,i)=>({backgroundColor:colors[i%4],borderColor:colors[i%4],borderWidth:type==='doughnut'?0:2,borderRadius:4,...s}))},plugins:[{id:'hrFigures',afterDraw(c){
 const ctx=c.ctx;ctx.save();ctx.textAlign='center';ctx.fillStyle='#16364b'
 if(type==='doughnut'&&c.chartArea){
 const {left,right,top,bottom}=c.chartArea,x=(left+right)/2,y=(top+bottom)/2
 ctx.font='bold 23px '+Chart.defaults.font.family;ctx.fillText(c.options.hrCenter||'',x,y)
 ctx.font='12px '+Chart.defaults.font.family;ctx.fillText('Working '+format(data.working),x,y+23)
 c.getDatasetMeta(0).data.forEach((arc,i)=>{const v=c.data.datasets[0].data[i];if(!v)return;const p=arc.tooltipPosition();ctx.font='bold 13px '+Chart.defaults.font.family;ctx.fillStyle='white';ctx.fillText(format(v),p.x,p.y)})
 }
 if(c.options.indexAxis==='y'){ctx.font='12px '+Chart.defaults.font.family;c.data.datasets.forEach((ds,k)=>c.getDatasetMeta(k).data.forEach((bar,i)=>{const v=ds.data[i];if(v==null)return;ctx.fillStyle='#16364b';ctx.textAlign=v<0?'right':'left';ctx.fillText(format(Math.abs(v)),bar.x+(v<0?-5:5),bar.y+4)}))}
 ctx.restore()
 }}],options:{animation:false,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,pointStyle:'circle',boxWidth:8}}},scales:type==='doughnut'?{}:{y:{beginAtZero:true}},...extra}})
  return {el,instance}
 }
 const ring=chart('Đi làm và nghỉ · Active '+format(data.active),'doughnut',['Working','Nghỉ'],[{data:[data.working,data.off],backgroundColor:['#008561','#d95551']}],{hrCenter:format(data.attendance,'%')})

 const gap=data.target==null?null:data.target-data.working
 const plan=chart('Working và tiêu chuẩn · '+format(data.target),'doughnut',['Working trong tiêu chuẩn','Thiếu'],[{data:data.target==null?[]:[Math.min(data.working,data.target),Math.max(0,gap)],backgroundColor:['#164eaa','#df7928']}],{hrCenter:data.target==null?'—':(gap>=0?'Thiếu ':'Vượt ')+format(Math.abs(gap))})
 const loading=panel('Đang tải lịch sử nhân sự','',grid)
 let history=[]
 const dates=[]
 for(let d=day;d.slice(0,7)===day.slice(0,7);d=new Date(Date.parse(d)-86400000).toISOString().slice(0,10))dates.push(d)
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
 history=history.filter(h=>!h.data||h.data.working>0||h.data.active>0)
 const labels=history.map(r=>r.date.slice(8)+'/'+r.date.slice(5,7))
 const group=type=>{
  const k=String(type).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'')
  return /^(ct|chinhthuc|official|permanent)$/.test(k)?0:/^(hn|sv|huongnghiep|sinhvien|student)/.test(k)?1:/^(tvnh|thoivunganhan|shortterm)/.test(k)?3:2
 }
 const names=['Chính thức','Hướng nghiệp','Thời vụ dài hạn','Thời vụ ngắn hạn']
 const values=history.map(h=>{
  if(!h.data)return null
  const totals=[0,0,0,0]
  for(const r of h.data.structure||h.data.rows)totals[group(r.type)]+=r.active??r.working+r.off
  return totals
 })
 chart('Cơ cấu nhân sự theo thời gian','bar',labels,names.map((label,i)=>({label,data:values.map(v=>v?.[i]??null),stack:'active'})),{scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true}}})
 const attendance=chart('Tỷ lệ đi làm theo ngày','line',labels,[])
 const select=add(attendance.el,'select');select.ariaLabel='Phân nhóm tỷ lệ đi làm'
 for(const [value,text] of [['shift','Theo ca'],['type','Theo loại nhân sự'],['department','Theo bộ phận']])add(select,'option',text).value=value
 const scale=add(attendance.el,'button','Xem đủ 0–100%');scale.type='button'
 let fullScale=false
 scale.onclick=()=>{fullScale=!fullScale;select.onchange()}
 const axisNote=add(attendance.el,'small','')
 select.onchange=()=>{
  const field=select.value||'shift'
  const groups=field==='type'?names:[...new Set(history.flatMap(h=>(h.data?.allRows||h.data?.rows||[]).map(r=>r[field])))]
  attendance.instance.data.datasets=groups.map((label,i)=>({label,borderColor:colors[i%4],borderDash:[[],[7,4],[2,4]][i%3],pointStyle:['circle','rect','triangle'][i%3],pointRadius:3,spanGaps:false,data:history.map(h=>{
   if(!h.data)return null
   const rows=(h.data.allRows||h.data.rows).filter(r=>(field==='type'?names[group(r.type)]:r[field])===label)
   const work=rows.reduce((n,r)=>n+r.working,0),active=rows.reduce((n,r)=>n+r.working+r.off,0)
   return active?100*work/active:null
  })}))
  const observed=attendance.instance.data.datasets.flatMap(ds=>ds.data).filter(Number.isFinite)
  let lo=0,hi=100
  if(!fullScale&&observed.length){
   lo=Math.max(0,Math.floor((Math.min(...observed)-3)/5)*5)
   hi=Math.min(100,Math.ceil((Math.max(...observed)+3)/5)*5)
   if(hi-lo<10){lo=Math.max(0,hi-10);hi=Math.min(100,lo+10)}
  }
  attendance.instance.options.scales.y={min:lo,max:hi,ticks:{callback:v=>v+'%',maxTicksLimit:6}}
  attendance.instance.options.plugins.tooltip={callbacks:{label:ctx=>ctx.dataset.label+' · '+format(ctx.raw,'%')}}
  scale.textContent=fullScale?'Phóng vùng dữ liệu':'Xem đủ 0–100%'
  scale.setAttribute('aria-pressed',String(fullScale))
  axisNote.textContent='Trục tỷ lệ '+lo+'–'+hi+'%'
  attendance.instance.update()
 }
 select.onchange()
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
  const buckets=new Map(),source=data.movement
  if(!source){movement.instance.data.labels=[];movement.instance.update();return}
  for(let d=source.start;d<=source.end;d=new Date(Date.parse(d)+86400000).toISOString().slice(0,10)){
   let key=d
   if(period.value==='month')key=d.slice(0,7)
   if(period.value==='week'){const dt=new Date(d);dt.setUTCDate(dt.getUTCDate()-(dt.getUTCDay()+6)%7);key=dt.toISOString().slice(0,10)}
   const row=buckets.get(key)||{joined:0,left:0}
   const event=source.events.find(r=>r.date===d)
   row.joined+=event?.joined||0;row.left+=event?.left||0;buckets.set(key,row)
  }
  movement.instance.data.labels=[...buckets.keys()]
  movement.instance.data.datasets[0].data=[...buckets.values()].map(r=>r.joined)
  movement.instance.data.datasets[1].data=[...buckets.values()].map(r=>-r.left)
  movement.el.querySelector('.hrPlot').style.height=Math.max(230,buckets.size*42)+'px'
  movement.instance.update()
 }
 period.onchange()
 add(movement.el,'p',data.movement?'Vào mới theo ngày gia nhập · Nghỉ theo Relieving Date, trạng thái Left · Nghỉ việc biểu diễn phía âm. Kỳ đầu/cuối chỉ gồm ngày trong phạm vi '+data.movement.start+' → '+data.movement.end:'Chưa đọc được dữ liệu Employee. Kiểm tra quyền đọc và cấu hình nguồn.')
 const staffing=data.staffing?.filter(r=>r.date===day)||[]
 chart('Tiêu chuẩn và thực tế theo phòng ban','bar',staffing.map(r=>r.department),[{label:'Tiêu chuẩn',data:staffing.map(r=>r.target)},{label:'Working',data:staffing.map(r=>r.working)}])
 if(!staffing.length)add(grid,'p','Chưa có định biên theo phòng ban ngày '+day+'.')
}
