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
  const daily=(data.daily||[]).slice().sort((a,b)=>a.date.localeCompare(b.date))
  const native=data.basis==='ng/output'
  if(native&&data.teams.length){
   const teams=block('OQC theo ca','Lượt lỗi khớp sản lượng được trình bày riêng.')
   table(teams,['Ca','Output','Lượt lỗi','Đã khớp','OQC','Scrap (EA)'],data.teams.map(r=>[r.label,format(r.output),format(r.ng),format(r.matchedNg),format(r.rate,'%'),format(r.scrapCount)]))
  }
  if(native&&data.defectGroups?.length){
   const group=block('Nhóm lỗi OQC','Top 10 theo lượt lỗi · Ngày chọn')
   bars(group,[...data.defectGroups].sort((a,b)=>b.ng-a.ng).slice(0,10).map(r=>[r.label,r.ng]),'lượt')
  }
  comparison('Tỷ lệ lỗi OQC theo model',data.models)
  const trend=block(native?'Xu hướng lỗi OQC':'OQC theo ngày',native?'Theo các ngày NextERP trả về':data.goal==null?'Chưa có ngưỡng OQC từ NextERP':'Kế hoạch ≤ '+format(data.goal,'%'))
  const points=daily.filter(r=>!r.model&&r.rate!=null)
  if(native&&daily.length){
   chooser(trend,'Chỉ số xu hướng',['Tỷ lệ OQC','Lượt lỗi OQC','Output'],(body,i)=>{
    const field=['rate','ng','output'][i]
    dailyColumns(body,daily,field,['%','','EA'][i])
   })
  }else if(points.length)bars(trend,points.map(r=>[r.date,r.rate]),'%',data.goal)
  else missing(trend,'lịch sử OQC')
  if(native){
   const hours=block('OQC theo giờ')
   if(data.hours.length)table(hours,['Giờ','Output','Lượt lỗi','OQC'],data.hours.map(r=>[r.label,format(r.output),format(r.ng),format(r.rate,'%')]))
   else missing(hours,'số liệu theo giờ')
  }else comparison('OQC theo giờ',data.hours)
  comparison('OQC theo line',data.rows.map(r=>({...r,label:r.line})))
  comparison('Tỷ lệ Scrap theo model',data.scrapModels,native?'Hôm trước':'Cùng kỳ')
  const scrap=block('Xu hướng Scrap theo ngày')
  const models=[...new Set(daily.map(r=>r.model).filter(Boolean))]
  if(native)dailyColumns(scrap,daily,'scrap','%')
  else chooser(scrap,'Model Scrap',['Toàn nhà máy',...models],(body,i)=>{
   const rows=daily.filter(r=>(r.model||null)===(models[i-1]||null)&&r.scrap!=null)
   if(rows.length)bars(body,rows.map(r=>[r.date,r.scrap]),'%')
   else missing(body,'lịch sử Scrap')
  })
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
  const idle=block('Top 7 mã Pending Loss > 2.000','Theo số lượng tồn NextERP. Đơn vị theo từng mã chưa được API xác nhận.')
  chooser(idle,'Lọc mã tồn',['Tất cả mã','Không có kế hoạch và ngừng trên 30 ngày'],(body,i)=>{
   const rows=ea.filter(r=>r.qty>2000&&(!i||r.idle>30&&Array.isArray(r.plans)&&!r.plans.some(p=>p>=day))).sort((a,b)=>b.qty-a.qty).slice(0,7)
   if(rows.length)bars(body,rows.map(r=>[r.code,r.qty]),'')
   else add(body,'p',i?'Chưa có mã đủ điều kiện trong dữ liệu đã xác nhận. Cần lịch sản xuất và số ngày ngừng máy để lọc.':'Không có mã tồn trên 2.000 trong báo cáo.')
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
