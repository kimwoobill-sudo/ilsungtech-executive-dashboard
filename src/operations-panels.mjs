// Dates are business dates, independent of the browser's time zone.
export function planWindow(day,back){
 const d=new Date(day),month=d.getUTCMonth()+(back?-1:1)
 const last=new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate()
 d.setUTCMonth(month,Math.min(d.getUTCDate(),last))
 const edge=d.toISOString().slice(0,10)
 return back?[edge,day]:[day,edge]
}
export function unplanned(codes,day,back){
 const [start,end]=planWindow(day,back)
 return codes.filter(r=>r.unit==='EA'&&r.qty>0&&Array.isArray(r.plans)&&!r.plans.some(p=>p>=start&&p<=end))
  .sort((a,b)=>b.qty-a.qty).slice(0,10)
}
export function renderPanels(report,data,day,ui){
 const {add,panel,cards,bars,table,format,output}=ui
 const grid=add(output,'div');grid.className='grid opGrid'
 function block(title,note){
  return panel(title,note,grid)
 }
 function chooser(el,title,values,render){
  const label=add(el,'label',title),select=add(label,'select')
  select.setAttribute('aria-label',title)
  values.forEach((v,i)=>{add(select,'option',v).value=String(i)})
  const body=add(el,'div')
  select.onchange=()=>{body.replaceChildren();render(body,Number(select.value))}
  select.onchange()
 }
 const missing=(el,what)=>add(el,'p','NextERP chưa cung cấp '+what+'.').className='sub'
 function dailyColumns(el,rows,field,unit){
  if(!rows.some(r=>r[field]!=null))return missing(el,'số liệu theo ngày')
  const chart=add(el,'div');chart.className='oqcColumns'
  const max=Math.max(0.01,...rows.map(r=>r[field]??0))
  for(const row of rows){
   const value=row[field],column=add(chart,'div')
   column.title=row.date+' · '+format(value,unit)
   add(column,'b',format(value,unit))
   const track=add(column,'div'),fill=add(track,'span')
   fill.style.height=100*(value??0)/max+'%'
   if(field==='rate'&&row.goal!=null&&value>row.goal)fill.style.background='#c65432'
   add(column,'small',row.date.slice(8)+'/'+row.date.slice(5,7))
  }
  chart.scrollLeft=chart.scrollWidth
 }
 function comparison(title,rows,period='Hôm trước'){
  const el=block(title)
  if(!rows?.length)return missing(el,'số liệu phân tích')
  table(el,['Nhóm','Kỳ chọn',period,'Δ điểm %'],rows.map(r=>{
   const delta=r.rate==null||r.previous==null?null:r.rate-r.previous
   return [r.label,format(r.rate,'%'),format(r.previous,'%'),(delta>=.05-1e-10?'⚠ ':'')+format(delta)]
  }))
 }
 if(report==='quality'){
  let daily=(data.daily||[]).slice().sort((a,b)=>a.date.localeCompare(b.date))
  const native=data.basis==='ng/output'
  function pareto(title,rows,field){
   const el=block(title,'Cột giảm dần · '+(field==='scrapCount'?'Số Scrap (EA) và tỷ trọng tích lũy':'Lượt lỗi và tỷ trọng tích lũy')+' · Mốc 80%')
   const values=(rows||[]).filter(r=>Number.isFinite(r[field])&&r[field]>=0).sort((a,b)=>b[field]-a[field])
   if(!values.length||!values.some(r=>r[field]>0))return missing(el,'số liệu lỗi lớn hơn 0 để lập Pareto')
   const total=values.reduce((n,r)=>n+r[field],0),max=Math.max(1,...values.map(r=>r[field]))
   const w=Math.max(600,values.length*85),points=[];let acc=0
   const box=add(el,'div');box.className='scroll'
   const ns='http://www.w3.org/2000/svg',svg=output.ownerDocument.createElementNS(ns,'svg')
   svg.setAttribute('viewBox','0 0 '+w+' 300');svg.style.minWidth=w+'px';box.append(svg)
   const draw=(tag,attrs,text)=>{const n=output.ownerDocument.createElementNS(ns,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);n.textContent=text||'';svg.append(n)}
   draw('path',{d:'M20 64 H'+(w-10),stroke:'#d95551','stroke-dasharray':'6 4'})
   values.forEach((r,i)=>{
    const x=30+i*(w-40)/values.length,bw=(w-40)/values.length-12,h=200*r[field]/max
    draw('rect',{x,y:224-h,width:bw,height:h,fill:'#164eaa',rx:3})
    if(Number.isFinite(r.rate))draw('text',{x,y:270,'font-size':11,fill:'#546c88'},'Tỷ lệ '+format(field==='scrapCount'?r.scrap:r.rate,'%'))

    draw('text',{x,y:240,'font-size':11},r.label||r.line)
    draw('text',{x,y:218-h,'font-size':11},format(r[field]))
    acc+=r[field];const percent=total?100*acc/total:0
    points.push((x+bw/2)+','+(224-2*percent))
    draw('text',{x:x+bw/2,y:215-2*percent,'font-size':11,fill:'#ac6400'},format(percent,'%'))
   })
   draw('polyline',{points:points.join(' '),fill:'none',stroke:'#d99a28','stroke-width':3})
  }
  pareto('Nhóm lỗi OQC',data.defectGroups,'ng')
  pareto('Pareto lỗi OQC theo model',data.models,'ng')
  pareto('Pareto lỗi OQC theo line',data.rows,'ng')
  pareto('Pareto Scrap theo model',data.models,'scrapCount')
  const trend=block('Xu hướng lỗi OQC theo ngày','Ca A · Ca C · Total · Ngưỡng '+format(data.goal,'%'))
  const legend=add(trend,'div');legend.className='oqcLegend'
  const body=add(trend,'div'),enabled=new Set(['total'])
  const buttons=[]
  for(const [key,label,color] of [['A','Ca A','#164eaa'],['C','Ca C','#008561'],['total','Total','#8055c7']]){
   const button=add(legend,'button','● '+label);button.type='button';button.style.color=color
   button.onclick=()=>{enabled.has(key)?enabled.delete(key):enabled.add(key);paintTrend()}
   buttons.push([key,button])
  }
  function paintTrend(){
  const old=body.querySelector('.scroll'),left=old?.scrollLeft||0,follow=!old||old.scrollWidth-old.clientWidth-left<24
  body.replaceChildren()
  for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(enabled.has(key)))
  const ns='http://www.w3.org/2000/svg',svg=output.ownerDocument.createElementNS(ns,'svg'),wrap=add(body,'div')
  requestAnimationFrame(()=>{wrap.scrollLeft=follow?wrap.scrollWidth:left})
  wrap.className='scroll';wrap.append(svg)
  const history=data.shiftHistory||[],w=Math.max(600,history.length*65)
  svg.setAttribute('viewBox','0 0 '+w+' 280');svg.style.minWidth=w+'px'
  const draw=(tag,attrs,text)=>{const n=output.ownerDocument.createElementNS(ns,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);n.textContent=text||'';svg.append(n)}
  const max=Math.max(data.goal*1.3,1,...history.flatMap(r=>[r.A,r.C,r.total]).filter(Number.isFinite)),y=v=>230-200*v/max
  draw('path',{d:'M25 '+y(data.goal)+' H'+(w-15),stroke:'#d95551','stroke-dasharray':'6 4'})
  for(const [key,color] of [['A','#164eaa'],['C','#008561'],['total','#8055c7']]){
   if(!enabled.has(key))continue
   const points=[]
   history.forEach((r,i)=>{const x=30+i*(w-60)/Math.max(1,history.length-1),v=r[key]
    if(v!=null){draw('text',{x,y:y(v)-10,'font-size':11,fill:color},format(v,'%'));points.push(x+','+y(v));draw('circle',{cx:x,cy:y(v),r:4,fill:v>data.goal?'#d95551':color})}
    if(key===[...enabled][0])draw('text',{x,y:254,'font-size':10},r.date.slice(8))
   })
   draw('polyline',{points:points.join(' '),stroke:color,fill:'none','stroke-width':2})
  }
  }
  paintTrend()
  const scrap=block('Xu hướng Scrap theo ngày')
  trend.className+=' qualityTrend'
  scrap.className+=' qualityTrend'
  const models=[...new Set(daily.map(r=>r.model).filter(Boolean))]
  const scrapBody=add(scrap,'div')
  if(native){dailyColumns(scrapBody,daily,'scrap','%');requestAnimationFrame(()=>{const chart=scrapBody.querySelector('.oqcColumns');if(chart)chart.scrollLeft=chart.scrollWidth})}
  else chooser(scrap,'Model Scrap',['Toàn nhà máy',...models],(body,i)=>{
   const rows=daily.filter(r=>(r.model||null)===(models[i-1]||null)&&r.scrap!=null)
   if(rows.length)bars(body,rows.map(r=>[r.date,r.scrap]),'%')
   else missing(body,'lịch sử Scrap')
  })
  const heat=block('Heatmap tỷ lệ lỗi OQC theo model và ngày','Tháng '+day.slice(5,7)+'/'+day.slice(0,4)+' · Lỗi / sản lượng (%) · — khi chưa có sản lượng hoặc chưa tải được')
  heat.className+=' qualityModelHeat'
  const heatWrap=add(heat,'div');heatWrap.className='scroll oqcModelHeat'
  let firstHeat=true
  function paintHeat(){
   const left=heatWrap.scrollLeft,top=heatWrap.scrollTop
   heatWrap.replaceChildren()
   const start=day.slice(0,8)+'01',end=new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7),0)).getUTCDate()
   const days=Array.from({length:end},(_,i)=>day.slice(0,8)+String(i+1).padStart(2,'0'))
   const snapshots=new Map((data.modelHistory||[]).filter(r=>r.date>=start&&r.date.slice(0,7)===day.slice(0,7)).map(r=>[r.date,r.models]))
   const names=[...new Set([...snapshots.values()].flatMap(rows=>rows.map(r=>r.label)))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}))
   const t=add(heatWrap,'table'),head=add(t,'tr');add(head,'th','Model')
   days.forEach(d=>{const th=add(head,'th',d.slice(8)+'/'+d.slice(5,7));th.dataset.date=d})
   for(const name of names){
    const tr=add(t,'tr');add(tr,'th',name)
    for(const date of days){
     const row=snapshots.get(date)?.find(r=>r.label===name),value=Number.isFinite(row?.ng)&&row.output>0?100*row.ng/row.output:null
     const td=add(tr,'td',value==null?'—':format(value,'%'))
     if(value!=null){td.style.background=value>data.goal?'#f0b9b4':value>data.goal*.75?'#f4dfaa':'#c5e4db';td.title=name+' · '+date+' · '+format(row.ng)+' / '+format(row.output)}
    }
   }
   if(!names.length)add(heatWrap,'p',native&&!data.historyComplete?'Đang tải dữ liệu model trong tháng…':'Chưa có dữ liệu OQC theo model/ngày trong tháng.')
   const follow=firstHeat;if(names.length)firstHeat=false
   requestAnimationFrame(()=>{const target=head.querySelector('[data-date="'+day+'"]');heatWrap.scrollLeft=follow&&target?Math.max(0,target.getBoundingClientRect().right-heatWrap.getBoundingClientRect().left+heatWrap.scrollLeft-heatWrap.clientWidth+8):left;heatWrap.scrollTop=top})
  }
  paintHeat()
  return {updateQuality(next){
   data=next;daily=(data.daily||[]).slice().sort((a,b)=>a.date.localeCompare(b.date));paintTrend();paintHeat()
   if(native){const old=scrapBody.querySelector('.oqcColumns'),left=old?.scrollLeft||0,follow=!old||old.scrollWidth-old.clientWidth-left<24;scrapBody.replaceChildren();dailyColumns(scrapBody,daily,'scrap','%');requestAnimationFrame(()=>{const chart=scrapBody.querySelector('.oqcColumns');if(chart)chart.scrollLeft=follow?chart.scrollWidth:left})}
  }}

 }
 if(report==='pending'){
  const ea=data.codes.filter(r=>Number.isFinite(r.qty)&&r.qty>0)
  const top=block('Top 10 mã Pending Loss chưa có kế hoạch','Chỉ tính mã có lịch ERP xác nhận và đơn vị EA.')
  chooser(top,'Kỳ kế hoạch',['1 tháng tới','1 tháng qua'],(body,i)=>{
   add(body,'p',planWindow(day,i).join(' → '))
   const rows=unplanned(ea,day,i)
   if(rows.length)bars(body,rows.map(r=>[r.code,r.qty]),'EA')
   else if(ea.some(r=>Array.isArray(r.plans)))add(body,'p','Không có mã phù hợp trong dữ liệu đã xác nhận.')
   else missing(body,'lịch sản xuất theo mã EA')
  })
  comparison('Material Loss Rate theo model',data.lossModels,'Cùng kỳ')
  const mix=block('Cơ cấu Pending Loss theo loại vật tư','Giá trị còn lại theo mã')
  const groups=new Map()
  for(const r of data.codes)groups.set(r.kind,(groups.get(r.kind)||0)+r.remaining)
  table(mix,['Loại vật tư','Tồn'],Array.from(groups,([kind,v])=>[kind,format(v,'USD')]))
 }
 if(report==='manpower'){
  const types=new Map()
  for(const r of data.rows){
   const item=types.get(r.type)||{working:0,active:0}
   item.working+=r.working;item.active+=r.working+r.off;types.set(r.type,item)
  }
  const breakdown=block('Tỷ lệ đi làm theo nhóm')
  if(types.size)bars(breakdown,[...types].filter(([,r])=>r.active).map(([name,r])=>[name,100*r.working/r.active]),'%')
  else missing(breakdown,'nhóm nhân lực')
  const group=block('Cơ cấu nhân lực','Tỷ lệ đi làm = Working / Active')
  table(group,['Nhóm','Working','Active','Đi làm'],Array.from(types,([name,r])=>[name,format(r.working),format(r.active),format(r.active?100*r.working/r.active:null,'%')]))
  const shortage=block('Thiếu hụt nhân lực theo ngày','Tổng phần thiếu ở từng bộ phận trước bù trừ.')
  const history=data.staffing||[],departments=[...new Set(history.map(r=>r.department))]
  chooser(shortage,'Bộ phận',['Toàn nhà máy',...departments],(body,i)=>{
   const days=new Map()
   for(const r of history)if(!i||r.department===departments[i-1])days.set(r.date,(days.get(r.date)||0)+Math.max(0,r.target-r.working))
   if(days.size)bars(body,[...days].sort(([a],[b])=>a.localeCompare(b)),'người')
   else missing(body,'lịch định biên theo bộ phận')
  })
  const tenure=block('Thâm niên · Active'),groups=data.tenure||[]
  chooser(tenure,'Nhóm nhân lực',['Tất cả nhóm',...groups.map(r=>r.type)],(body,i)=>{
   if(!groups.length)return missing(body,'thâm niên')
   const labels=['Dưới 7 ngày','7 ngày – dưới 1 tháng','1 – dưới 3 tháng','3 – dưới 12 tháng','Từ 1 năm']
   bars(body,labels.map((name,k)=>[name,(i?[groups[i-1]]:groups).reduce((n,r)=>n+r.buckets[k],0)]),'người')
  })
  const hires=block('Nhân sự mới vào')
  if(data.hires?.length)table(hires,['Nhóm','Hôm nay','Tuần này','Tháng này'],data.hires.map(r=>[r.type,r.today,r.week,r.month]))
  else missing(hires,'số người mới vào')
 }
}
