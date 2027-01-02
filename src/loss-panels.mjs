import {trendDays} from './trend-days.mjs'
const kindOf=r=>{const k=String(r.kind).toLowerCase().replace(/[^a-z]/g,'');return k==='rear'?'rear':['vl','material','materials','small','smallmaterial'].includes(k)?'vl':null}
export const modelName=code=>{
  const name=code.models?.trim()
  if(!name)return 'Chưa có model'
  if(kindOf(code)==='rear'){
   const names=name.split(/[;,|\n]+/).map(s=>s.trim()).filter(Boolean)
   return names.find(s=>/block\s*3|\bb3\b/i.test(s))||names[0]||'Chưa có model'
  }
  return /[,;\n|]/.test(name)?'Dùng chung nhiều model':name
 }

export async function renderLoss(root,data,day,read,valid,ui){
 const {add,panel,format}=ui
 if(!window.Chart)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./chart.js';s.onload=resolve;s.onerror=reject;document.head.append(s)})
 if(!valid())return
 Chart.defaults.font.family=getComputedStyle(root).fontFamily
 Chart.defaults.color='#546c88'
 const grid=add(root,'div');grid.className='lossGrid'
 const colors=['#164eaa','#008561','#df7928','#8055c7']
 function chart(title,type,labels,sets,options={}){
  const el=panel(title,options.unit||'USD',grid),wrap=add(el,'div');wrap.className='lossPlot'
  const content=add(wrap,'div');content.style.height='100%'
  if(options.minChartWidth)content.style.minWidth=options.minChartWidth+'px'
  const canvas=add(content,'canvas')
  const instance=new Chart(canvas,{plugins:[{id:'lossLabels',afterDatasetsDraw(c){
   if(c.options.structureLabels){
    const ctx=c.ctx;ctx.save();ctx.textAlign='right';ctx.font='bold 11px '+Chart.defaults.font.family
    c.data.datasets.forEach((ds,k)=>{
     const i=ds.data.findLastIndex(Number.isFinite),point=c.getDatasetMeta(k).data[i]
     if(i<0||!point||ds.data[i]===0)return
     ctx.fillStyle=k?'#9c6d18':'#164eaa'
     ctx.fillText(ds.label+' '+format(Math.round(ds.data[i]))+' USD',c.chartArea.right,point.y-9)
    });ctx.restore();return
   }
   if(c.options.hideFigures)return
   if(!c.options.water){
    const ctx=c.ctx,meta=c.getDatasetMeta(0),values=c.data.datasets[0]?.data||[]
    ctx.save();ctx.font='bold 10px '+Chart.defaults.font.family;ctx.textAlign='center';ctx.fillStyle='#18364a'
    meta.data.forEach((point,i)=>{const value=values[i];if(!Number.isFinite(value))return
     if(c.options.quantityValues){
      ctx.save();ctx.translate(point.x,point.y-7);ctx.rotate(-Math.PI/2);ctx.textAlign='left'
      ctx.fillText(format(c.options.quantityValues[i])+' EA',0,-5);ctx.fillText(format(Math.round(value))+' USD',0,9);ctx.restore()
     }else if(c.options.verticalLabels){
      ctx.save();ctx.translate(point.x,point.y-7);ctx.rotate(-Math.PI/2);ctx.textAlign='left';ctx.fillText(format(Math.round(value)),0,0);ctx.restore()
     }else ctx.fillText(format(Math.round(value)),point.x,Math.max(c.chartArea.top+11,point.y-8))
    });ctx.restore();return
   }
   const ctx=c.ctx,bars=c.getDatasetMeta(0).data,values=c.data.datasets[0].data
   ctx.save();ctx.font='bold 11px '+Chart.defaults.font.family;ctx.textAlign='center';ctx.fillStyle='#18364a'
   bars.forEach((bar,i)=>{
    const pair=values[i],delta=pair[1]-pair[0],last=i===bars.length-1
    ctx.fillText((i>0&&!last&&delta>0?'+':'')+format(Math.round(last?pair[1]:delta)),bar.x,Math.min(c.scales.y.getPixelForValue(pair[0]),c.scales.y.getPixelForValue(pair[1]))-8)
   });ctx.restore()
  }}],type,data:{labels,datasets:sets.map((r,i)=>({backgroundColor:colors[i%4],borderColor:colors[i%4],borderWidth:type==='line'||r.type==='line'?2:0,borderRadius:3,...r}))},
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
 const dates=trendDays(day)
 const history=dates.map(date=>({date,snapshot:date===day?data:null}))
 const series=new Map((data.series||[]).map(r=>[r.date,r]))
 const labels=history.map(r=>r.date.slice(8)+'/'+r.date.slice(5,7))
 const issued=history.map(h=>h.snapshot?.dailyIssued??series.get(h.date)?.issued??null)
 const issuedChart=chart('Loss phát sinh theo ngày','line',labels,[{label:'Loss phát sinh (USD)',data:issued}])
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
 const aggregate=(codes,field)=>{
  const result=new Map()
  for(const code of codes||[]){const name=modelName(code);result.set(name,(result.get(name)||0)+(code[field]||0))}
  return result
 }
 const models=aggregate(data.codes,'issued')
 pareto('Pareto Loss phát sinh theo model',[...models].map(([label,value])=>({label,value})))
 const pendingChart=chart('Xu hướng Pending Loss lũy kế theo ngày','line',labels,[{label:'Pending Loss',data:history.map(h=>h.snapshot?.totals.current??series.get(h.date)?.current??null)}],{verticalLabels:true,layout:{padding:{top:50}}})
 const structures=()=>history.map(h=>{
  const original=series.get(h.date)
  if(Number.isFinite(original?.rear)&&Number.isFinite(original?.vl)&&Math.abs(original.rear+original.vl-original.current)<.05)return {rear:original.rear,vl:original.vl}
  if(!h.snapshot)return null
  const sum=kind=>h.snapshot.codes.filter(r=>kindOf(r)===kind).reduce((n,r)=>n+r.remaining,0)
  const rear=sum('rear'),vl=sum('vl')
  return Math.abs(rear+vl-h.snapshot.totals.current)<.05?{rear,vl}:null
 })
 const structure=structures()
 const area=chart('Cơ cấu Pending Loss · Rear và vật liệu nhỏ','line',labels,[{label:'Rear',data:structure.map(r=>r?.rear??null),fill:'origin',stack:'loss',borderWidth:2,backgroundColor:'#347ea499'},
  {label:'Vật liệu nhỏ',data:structure.map(r=>r?.vl??null),fill:'-1',stack:'loss',borderWidth:2,backgroundColor:'#dfad5599'}],{structureLabels:true,scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true}},spanGaps:false})
 const heat=panel('Heatmap Loss phát sinh theo line và ngày','USD · Hàng: line · Cột: ngày phát sinh Unplan',grid)
 const heatWrap=add(heat,'div');heatWrap.className='scroll lossHeat'
 function dailyLines(i){
  const h=history[i]
  const rows=(h.snapshot?.lineDaily??data.lineDaily)?.filter(r=>r.date===h.date)
  if(!rows?.length)return null
  const values=new Map()
  for(const r of rows)if(typeof r.line==='string'&&Number.isFinite(r.amount))values.set(r.line,(values.get(r.line)||0)+r.amount)
  return values.size?values:null
 }
 function drawHeat(){
  heatWrap.replaceChildren()
  const maps=history.map((_,i)=>dailyLines(i)),names=[...new Set(maps.flatMap(m=>m?[...m.keys()]:[]))].sort()
  if(!names.length){add(heatWrap,'p',Array.isArray(data.lineDaily)?'Không có Loss phát sinh theo line trong khoảng ngày này.':'Cần cập nhật API dashboard để lấy Daily loss theo line/ngày từ ERP.');return}
  const table=add(heatWrap,'table'),head=add(table,'tr');add(head,'th','Line')
  labels.forEach(label=>add(head,'th',label))
  const max=Math.max(1,...maps.flatMap(m=>m?[...m.values()].map(Math.abs):[]))
  for(const name of names){
   const tr=add(table,'tr');add(tr,'th',name)
   maps.forEach(map=>{
    const value=map?.get(name)??null,td=add(tr,'td',value==null?'—':format(Math.round(value)))
    if(value!=null)td.style.background=value<0?'#b9dfcf':value===0?'#f1f5f9':value/max>.6?'#e89590':value/max>.3?'#f2d38b':'#b9dfcf'
   })
  }
  requestAnimationFrame(()=>heatWrap.scrollLeft=heatWrap.scrollWidth)
 }
 drawHeat()
 const mainModel=code=>{
  const representative=modelName(code)
  return representative==='Chưa có model'?representative:(representative.match(/^[A-Za-z]+[0-9]+[A-Za-z]?(?=\s|$|Block)/)?.[0]||representative.split(/\s+/)[0])
 }
 const rearValues=new Map(),rearQty=new Map()
 for(const code of data.codes.filter(r=>kindOf(r)==='rear')){
  const model=mainModel(code)
  rearValues.set(model,(rearValues.get(model)||0)+code.remaining)
  rearQty.set(model,(rearQty.get(model)||0)+code.qty)
 }
 const rearNames=[...rearValues.keys()].sort((a,b)=>rearValues.get(b)-rearValues.get(a))
 chart('Pending Rear theo model chính','bar',rearNames,[{label:'Pending Rear (USD)',data:rearNames.map(m=>rearValues.get(m))}],
  {quantityValues:rearNames.map(m=>rearQty.get(m)),layout:{padding:{top:110}},minChartWidth:Math.max(600,rearNames.length*80),
   scales:{x:{ticks:{autoSkip:false,maxRotation:0}},y:{beginAtZero:true}}})
 function topCodes(title,positive){
  const unit='USD'
  const result=chart(title,'bar',[],[{label:positive?'Giá trị còn dương (USD)':'Giá trị (USD)',data:[]}],{unit,hideFigures:true,minChartWidth:770,scales:{x:{ticks:{autoSkip:false,maxRotation:0,font:{size:11}}},y:{beginAtZero:true}}})
  const label=add(result.el,'label','Loại vật tư'),select=add(label,'select')
  for(const [value,text] of [['rear','Rear'],['vl','Vật liệu nhỏ']])add(select,'option',text).value=value
  const empty=add(result.el,'small','')
  function update(){
   const kind=select.value||'rear'
   const rows=(positive?(data.positiveCodes||[]).map(r=>({...r,remaining:r.value})):data.codes).filter(r=>kindOf(r)===kind&&Number.isFinite(r.remaining)&&r.remaining>0).sort((a,b)=>b.remaining-a.remaining).slice(0,7)
   result.instance.data.labels=rows.map(r=>[r.code,kindOf(r)==='rear'?mainModel(r):modelName(r),format(positive?r.remaining:Math.round(r.remaining))+' '+unit])
   result.instance.data.datasets[0].data=rows.map(r=>r.remaining)
   result.instance.options.plugins.tooltip={callbacks:{label:c=>{
    const r=rows[c.dataIndex];return [format(r.remaining,unit),'Model '+(r.models||'—'),'SL '+format(r.qty)+(r.unit?' '+r.unit:''),'Line '+(r.line||'—')]
   }}}
   result.instance.update()
   const missingValues=positive&&data.positiveCodes?.filter(r=>kindOf(r)===kind&&!Number.isFinite(r.value)).length
   empty.textContent=rows.length?(missingValues?'Có '+missingValues+' mã chưa có đơn giá USD từ BOM Manager.':''):positive?(Array.isArray(data.positiveCodes)?(data.positiveCodes.some(r=>kindOf(r)===kind&&!Number.isFinite(r.value))?'Chưa có đơn giá USD từ BOM Manager. Cần cập nhật API dashboard hoặc kiểm tra giá và quyền đọc BOM Manager.':'Không có mã còn dương thuộc loại vật tư đang chọn.'):'Cần cập nhật API dashboard để lấy cột Còn dương từ ERP.'):'Không có mã phù hợp.'

  }
  select.onchange=update;update()
 }
 topCodes('Top 7 mã Pending Loss cao nhất',false)
 topCodes('Top 7 mã còn dương',true)
 const historyStatus=add(area.el,'small','Đang tải chi tiết cơ cấu theo ngày…')
 const heatStatus=add(heat,'small',Array.isArray(data.lineDaily)?'Nguồn: Daily loss · USD phát sinh theo line và ngày.':'Cần cập nhật API dashboard để lấy Daily loss theo line/ngày từ ERP.')
 let successes=1,failures=0
 // History already returned by ERP renders immediately. Enrich only the missing detail in background.
 const queue=[...history.keys()].reverse()
 let cursor=0
 async function worker(){
  while(cursor<history.length&&valid()){
   const i=queue[cursor++],h=history[i]
   if(h.date===day)continue
   h.snapshot=(await read(h.date,false,{report:'pending'}).catch(()=>null))?.pending??null
   if(h.snapshot)successes++;else failures++
   if(!valid())return
   if(h.snapshot){
    const row=h.snapshot.series?.find(r=>r.date===h.date)??series.get(h.date)
    if(row)series.set(h.date,row)
    issuedChart.instance.data.datasets[0].data[i]=h.snapshot.dailyIssued??row?.issued??null
    pendingChart.instance.data.datasets[0].data[i]=h.snapshot.totals.current
    issuedChart.instance.update('none')
    pendingChart.instance.update('none')
   }
   drawHeat()
   const mix=structures()
   area.instance.data.datasets[0].data=mix.map(r=>r?.rear??null)
   area.instance.data.datasets[1].data=mix.map(r=>r?.vl??null)
   area.instance.update()
  }
 }
 let started=false
 function startHistory(){
 if(started||!valid())return
 started=true
 Promise.all(Array.from({length:Math.min(2,history.length)},worker)).then(()=>{
  if(!valid())return
  const available=history.filter(h=>h.snapshot).length
  historyStatus.textContent='Đã tải '+available+'/'+history.length+' ngày'+(failures?' · '+failures+' ngày nguồn chưa trả dữ liệu hợp lệ.':'')
  const cells=history.map((_,i)=>dailyLines(i))
  heatStatus.textContent=cells.some(Boolean)?'Đã có dữ liệu '+cells.filter(Boolean).length+'/'+history.length+' ngày':Array.isArray(data.lineDaily)?'Không có Loss phát sinh theo line trong khoảng ngày này.':'Cần cập nhật API dashboard để lấy Daily loss theo line/ngày từ ERP.'
 }).catch(()=>{if(valid())historyStatus.textContent='Chưa tải đủ lịch sử. Nhấn Cập nhật để thử lại.'})
 }
 const observer=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){observer.disconnect();startHistory()}
 },{rootMargin:'100px'})
 observer.observe(issuedChart.el);observer.observe(pendingChart.el);observer.observe(area.el);observer.observe(heat)


}
