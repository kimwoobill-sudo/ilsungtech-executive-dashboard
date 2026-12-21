export async function renderLoss(root,data,day,read,valid,ui){
 const {add,panel,format}=ui
 if(!window.Chart)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./chart.js';s.onload=resolve;s.onerror=reject;document.head.append(s)})
 if(!valid())return
 Chart.defaults.font.family=getComputedStyle(root).fontFamily
 Chart.defaults.color='#546c88'
 const grid=add(root,'div');grid.className='lossGrid'
 const colors=['#164eaa','#008561','#df7928','#8055c7']
 function chart(title,type,labels,sets,options={}){
  const el=panel(title,'USD',grid),wrap=add(el,'div');wrap.className='lossPlot'
  const canvas=add(wrap,'canvas')
  const instance=new Chart(canvas,{plugins:[{id:'lossLabels',afterDatasetsDraw(c){
   if(!c.options.water)return
   const ctx=c.ctx,bars=c.getDatasetMeta(0).data,values=c.data.datasets[0].data
   ctx.save();ctx.font='bold 11px '+Chart.defaults.font.family;ctx.textAlign='center';ctx.fillStyle='#18364a'
   bars.forEach((bar,i)=>{
    const pair=values[i],delta=pair[1]-pair[0],last=i===bars.length-1
    ctx.fillText((i>0&&!last&&delta>0?'+':'')+format(Math.round(last?pair[1]:delta)),bar.x,Math.min(c.scales.y.getPixelForValue(pair[0]),c.scales.y.getPixelForValue(pair[1]))-8)
   });ctx.restore()
  }}],type,data:{labels,datasets:sets.map((r,i)=>({backgroundColor:colors[i%4],borderColor:colors[i%4],borderWidth:type==='line'?2:0,borderRadius:3,...r}))},
   options:{animation:false,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,boxWidth:8}},tooltip:{callbacks:{label:c=>c.dataset.label+' · '+format(Array.isArray(c.raw)?c.raw[1]-c.raw[0]:c.raw)}}},scales:{y:{beginAtZero:true}},...options}})
  return {el,instance}
 }
 const t=data.totals,parts=data.savingParts
 const named=[['QC Rework',parts?.rework],['Vendor Support',parts?.vendor],['Unplan Samsung',parts?.unplan],['Claim Fee',parts?.claim],['Dùng tồn dương',parts?.positive],['Saving khác',parts?.other]]
 const detailed=named.some(([,v])=>v>0)&&Math.abs(named.reduce((n,[,v])=>n+(v||0),0)-t.saving)<.005
 const steps=[['Đầu kỳ',t.opening],['Phát sinh',t.issued],...(detailed?named.filter(([,v])=>v>0).map(([l,v])=>[l,-v]):[['Saving',-t.saving]]),
  ...(t.offset?[['Offset',-t.offset]]:[]),...(t.adjust?[['Điều chỉnh',t.adjust]]:[])]
 let level=0
 const ranges=steps.map(([,v])=>[level,level+=v])
 chart('Biến động Pending Loss','bar',[...steps.map(([l])=>l),'Cuối kỳ'],[{label:'Pending Loss',data:[...ranges,[0,t.current]],backgroundColor:[...ranges.map(([a,b],i)=>i===0?'#347ea4':b>a?'#d95551':'#19846e'),'#347ea4']}],{water:true,layout:{padding:{top:24}},plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{maxRotation:0,font:{size:11}}},y:{beginAtZero:true,display:false}}})
 const dates=[...new Set([...(data.series||[]).map(r=>r.date),day])].sort()
 const history=dates.map(date=>({date,snapshot:date===day?data:null}))
 const series=new Map((data.series||[]).map(r=>[r.date,r]))
 const labels=history.map(r=>r.date.slice(8)+'/'+r.date.slice(5,7))
 const issued=history.map(h=>h.snapshot?.dailyIssued??series.get(h.date)?.issued??null)
 const savings=()=>history.map((h,i)=>{
  const previous=i?history[i-1]:null
  if(h.date.endsWith('-01'))return h.snapshot?.totals.saving??null
  if(!h.snapshot||!previous?.snapshot||Date.parse(h.date)-Date.parse(previous.date)!==86400000)return null
  return Number.isFinite(h.snapshot.totals.saving)&&Number.isFinite(previous.snapshot.totals.saving)?h.snapshot.totals.saving-previous.snapshot.totals.saving:null
 })
 const saving=savings()
 const dual=chart('Loss phát sinh và xử lý giảm','bar',labels,[{label:'Loss phát sinh',data:issued},{label:'Xử lý giảm',data:saving},
  {label:'Tỷ lệ giảm / phát sinh (%)',type:'line',yAxisID:'rate',data:issued.map((v,i)=>v>0&&saving[i]!=null?100*saving[i]/v:null)}],
  {scales:{y:{beginAtZero:true,title:{display:true,text:'USD'}},rate:{position:'right',beginAtZero:true,grid:{drawOnChartArea:false},title:{display:true,text:'%'}}}})
 add(dual.el,'small','Xử lý giảm tính theo chênh lệch Saving lũy kế giữa hai ngày liên tiếp. Dấu — khi thiếu ngày đối chiếu.')
 const fx=window.lossUsdRate?.(day)??26200
 const revenue=await read(day,true,{report:'revenue',period:'month'}).catch(()=>null)
 if(!valid())return
 const revenueDays=new Map((revenue?.revenue?.daily||[]).map(r=>[r.date,r.amount/fx]))
 const rates=history.map((h,i)=>revenueDays.get(h.date)>0&&issued[i]!=null?100*issued[i]/revenueDays.get(h.date):null)
 chart('Xu hướng giá trị và tỷ lệ Loss','bar',labels,[{label:'Loss phát sinh (USD)',data:issued},
  {label:'Loss / doanh thu (%)',type:'line',yAxisID:'rate',data:rates}],
  {scales:{y:{beginAtZero:true,title:{display:true,text:'USD'}},rate:{position:'right',beginAtZero:true,grid:{drawOnChartArea:false},title:{display:true,text:'%'}}}})
 const ratio=chart('Tỷ lệ Loss / doanh thu','line',labels,[{label:'Loss phát sinh / doanh thu (%)',data:rates}],
  {scales:{y:{beginAtZero:true,ticks:{callback:v=>v+'%'}}}})
 add(ratio.el,'small','Quy doanh thu sang USD · 1 USD = '+format(fx,'VND')+' · Tỷ giá chỉnh trong Quản trị theo tháng.')
 if(!rates.some(Number.isFinite))add(ratio.el,'p','Chưa đủ doanh thu cùng ngày để tính tỷ lệ.')
 function pareto(title,rows){
  const sorted=rows.filter(r=>Number.isFinite(r.value)&&r.value>0).sort((a,b)=>b.value-a.value)
  const top=sorted.slice(0,7),other=sorted.slice(7).reduce((n,r)=>n+r.value,0)
  if(other)top.push({label:'Others',value:other})
  const total=top.reduce((n,r)=>n+r.value,0);let acc=0
  const p=chart(title,'bar',top.map(r=>r.label),[{label:'Giá trị (USD)',data:top.map(r=>r.value)},
   {label:'Tích lũy (%)',type:'line',yAxisID:'rate',data:top.map(r=>total?100*(acc+=r.value)/total:null),backgroundColor:'#df7928',borderColor:'#df7928'},
   {label:'Mốc 80%',type:'line',yAxisID:'rate',data:top.map(()=>80),borderDash:[6,4],pointRadius:0,borderColor:'#d95551'}],
   {scales:{y:{beginAtZero:true},rate:{min:0,max:100,position:'right',grid:{drawOnChartArea:false},ticks:{callback:v=>v+'%'}}}})
  if(!top.length)add(p.el,'p','Chưa có giá trị dương phù hợp.')
 }
 const models=new Map();let unallocated=0
 for(const code of data.codes){
  const model=code.models?.trim()
  if(!model||/[,;\n|]/.test(model)){unallocated+=Math.max(0,code.issued);continue}
  models.set(model,(models.get(model)||0)+code.issued)
 }
 pareto('Pareto Loss phát sinh theo model',[...models].map(([label,value])=>({label,value})))
 if(unallocated)add(grid,'p',format(unallocated,'USD')+' phát sinh chưa phân bổ model duy nhất, chưa đưa vào Pareto model.')
 chart('Xu hướng Pending Loss lũy kế theo ngày','line',labels,[{label:'Pending Loss',data:history.map(h=>h.snapshot?.totals.current??series.get(h.date)?.current??null)}])
 const structures=()=>history.map(h=>{
  if(!h.snapshot)return null
  const sum=kind=>h.snapshot.codes.filter(r=>r.kind===kind).reduce((n,r)=>n+r.remaining,0)
  const rear=sum('rear'),vl=sum('vl')
  return Math.abs(rear+vl-h.snapshot.totals.current)<.05?{rear,vl}:null
 })
 const structure=structures()
 const area=chart('Cơ cấu Pending Loss · Rear và vật liệu nhỏ','line',labels,[{label:'Rear',data:structure.map(r=>r?.rear??null),fill:true,stack:'loss',backgroundColor:'#164eaa66'},
  {label:'Vật liệu nhỏ',data:structure.map(r=>r?.vl??null),fill:true,stack:'loss',backgroundColor:'#df792866'}],{scales:{y:{stacked:true,beginAtZero:true}}})
 const heat=panel('Heatmap Loss theo model và line','',grid)
 add(heat,'p','Nguồn hiện chưa có giá trị Loss giao nhau giữa model và line cùng sản lượng tương ứng. Chưa thể tính đúng VND/EA.')
 pareto('Top 7 mã Pending Loss cao nhất + Others',data.codes.map(r=>({label:r.code,value:r.remaining})))
 pareto('Top 7 mã tồn dương + Others · Theo giá trị',data.codes.filter(r=>r.qty>0).map(r=>({label:r.code,value:r.remaining})))
 // History already returned by ERP renders immediately. Enrich only the missing detail in background.
 let cursor=0
 async function worker(){
  while(cursor<history.length){
   const i=cursor++,h=history[i]
   if(h.date===day)continue
   h.snapshot=(await read(h.date,false,{report:'pending'}).catch(()=>null))?.pending??null
   if(!valid())return
   const next=savings(),mix=structures()
   dual.instance.data.datasets[1].data=next
   dual.instance.data.datasets[2].data=issued.map((v,j)=>v>0&&Number.isFinite(next[j])?100*next[j]/v:null)
   dual.instance.update()
   area.instance.data.datasets[0].data=mix.map(r=>r?.rear??null)
   area.instance.data.datasets[1].data=mix.map(r=>r?.vl??null)
   area.instance.update()
  }
 }
 Promise.all(Array.from({length:Math.min(4,history.length)},worker)).catch(()=>{})

}
