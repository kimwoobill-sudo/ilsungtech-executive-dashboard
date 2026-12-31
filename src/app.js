import {planReader,finalST,modelKey} from './auto-production.mjs'
import {lossAlerts,oqcAlerts,recentLosses} from './action-alerts.mjs'
import {previousPlannedDay} from './comparison.mjs'
import {lineConfirmTeams,hourEnd,scheduledMinutes,hourlyGoals,productionProgress,rank,cumulative as cum,previousPeriod,priorOutput,byST,validTarget} from './production.mjs'
window.previousPlannedDay=previousPlannedDay
import {createClient} from '@supabase/supabase-js'
import {mountOperationsLive} from './operations-live.mjs'
window.mountOperationsLive=mountOperationsLive
const host=document.getElementById('live')
const root=host.attachShadow({mode:'open'})
root.append(document.getElementById('production').content.cloneNode(true))
const el=x=>root.getElementById(x)||document.getElementById(x),status=el('status'),out=el('results'),date=el('date')
const iso=t=>new Date(t).toISOString().slice(0,10)
const today=()=>iso(Date.now()+7*3600000)
const previous=d=>iso(Date.parse(d)-86400000)
const vn=d=>d.split('-').reverse().join('/')
const productionDay=()=>iso(Date.now()-3600000)
const liveShift=()=>new Date(Date.now()-3600000).getUTCHours()<12?'Day':'Night'
date.max=iso(Date.parse(today())+31*86400000)
date.value=productionDay()
let stMode='All',revenuePeriod='day'
const num=v=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:1}):'–'
const pct=v=>Number.isFinite(v)?num(v)+'%':'–'
const diff=(a,b)=>b>0&&a!=null?(a/b-1)*100:null
const change=v=>v==null?'Chưa có cơ sở so sánh':Math.abs(v)<.05?'Không đổi':(v>0?'▲ ':'▼ ')+pct(Math.abs(v))
function add(root,tag,text,css=''){let n=document.createElement(tag);n.className=css;n.textContent=text;root.append(n);return n}

document.addEventListener('keydown',e=>{if(e.key==='Escape')root.querySelector('.focus')?.classList.remove('focus')})
function panel(root,title,id){
 const box=add(root,'article',''),head=add(box,'div','','heading')
 box.id=id;add(head,'h2',title)
 let full=add(head,'button','⛶')
 full.title=full.ariaLabel='Bật hoặc thoát toàn màn hình'
 full.onclick=async()=>{
 if(document.fullscreenElement)return document.exitFullscreen()
 if(box.classList.contains('focus'))return box.classList.remove('focus')
 try{await box.requestFullscreen()}catch{box.classList.add('focus')}
 }
 return box
}
const targetKey='ils-executive.stTarget'
let stTarget=65
try{
 const saved=Number(localStorage.getItem(targetKey))
 if(validTarget(saved))stTarget=saved
}catch{}
window.defaultST=stTarget
let syncGoal=()=>{}
const qty=v=>v===0?'0':num(v)
const rate=v=>v===0?'0%':pct(v)

function plot(box,labels,series,unit='',goals=[],goal=stTarget){
 if(!labels.length)return add(box,'small','Chưa có dữ liệu')
 const compact=!!box.closest('#month')
 const topPad=goals.length?40:0
 let scroll=add(box,'div','','scroll'),w=compact?Math.max(620,labels.length*68):Math.max(900,labels.length*79),max=Math.max(...goals,unit?100:1,...series.flat().filter(Number.isFinite)),x=i=>labels.length===1?w/2:58+i*(w-106)/(labels.length-1),y=v=>compact?138-102*v/max:258+topPad-210*v/max
 let svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 '+w+(compact?' 180':' '+(312+topPad)));svg.style.minWidth=w+'px';svg.classList.add('plot');scroll.append(svg)
 function draw(tag,props,txt=''){let n=document.createElementNS(svg.namespaceURI,tag);for(let k in props)n.setAttribute(k,props[k]);n.textContent=txt;svg.append(n);return n}
 const label=(i,h,t,color='#546c88')=>draw('text',{x:x(i),y:h,'text-anchor':'middle','font-size':13,'font-weight':600,fill:color,stroke:'white','stroke-width':3,'paint-order':'stroke'},t)
 for(let i=0;i<=4;i++)draw('path',{d:'M25 '+y(max*i/4)+' H'+(w-20),stroke:'#dde7f2','stroke-dasharray':'5 4'})
 if(goals.length){
  const color='#dc7414'
  draw('polyline',{points:goals.map((v,i)=>x(i)+','+y(v)).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':'9 5'})
  goals.forEach((v,i)=>{
   const ceiling=Math.min(y(v),...series.map(s=>s[i]).filter(Number.isFinite).map(y))
   label(i,Math.max(14,ceiling-40),qty(v),color).classList.add('planLabel')
   draw('circle',{cx:x(i),cy:y(v),r:4,fill:color})
  })
 }
 if(unit)draw('path',{d:'M25 '+y(goal)+' H'+(w-20),stroke:'#e48228','stroke-width':2,'stroke-dasharray':'6 4'})
 labels.forEach((l,i)=>label(i,compact?168:302+topPad,l))
 series.forEach((s,j)=>{
 let color=['#164eaa','#008561'][j],points=[]
 s.forEach((v,i)=>{if(v!=null)points.push(x(i)+','+y(v))})
 draw('polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':3.5,'stroke-linejoin':'round','stroke-dasharray':j?'7 4':'none'})
 })
 series.forEach((s,j)=>s.forEach((v,i)=>{
 if(v==null)return
 let other=series[1-j]?.[i],above=other==null||v>other||v===other&&!j,color=['#164eaa','#008561'][j]
 draw('circle',{cx:x(i),cy:y(v),r:5,fill:color,stroke:'white','stroke-width':2})
 label(i,y(v)+(above?-12:21),qty(v)+unit,color)
 if(!j&&diff(v,other)<=-9.999)label(i,y(v)-10,'⚠','#c93928').classList.add('warn')
 }))
}
function bars(box,a,b,field,compare,aligned=false,unit="EA"){
 const group=data=>{let g=new Map();for(let r of data){let k=r[field]||'Khác';g.set(k,(g.get(k)||0)+r.output)}return g}
 let A=group(a),B=group(b),names=[...new Set([...A.keys(),...B.keys()])].sort((i,j)=>(A.get(j)||0)-(A.get(i)||0)),max=Math.max(1,...A.values(),...B.values())
 for(let name of names){
 let v=A.get(name)||0,p=B.get(name)||0,d=diff(v,p),line=add(box,'div','','pair')
 add(line,'b',name);add(line,'span',qty(v)+(compare?' / '+qty(p):'')+' '+unit)
 if(compare){let t=add(line,'b',p?change(d):v?'Mới':'–',d<0?'down':'up');if(unit==="EA"&&d<0&&(aligned||date.value<productionDay()))add(t,'span',' ⚠','warn')}
 for(let n of (compare?[v,p]:[v]).entries()){let bar=add(add(box,'div','',n[0]?'track prev':'track'),'i','');bar.style.width=100*n[1]/max+'%'}
 }
 if(!names.length)add(box,'small','Chưa có dữ liệu')
}

let showPage=()=>{}

let activate=()=>{}
const retry=add(status.parentNode,'button','Thử lại')
retry.hidden=true
const productionLinks=[['hour','Theo giờ'],['models','Theo model'],['lines','Theo line'],['month','Lũy kế tháng'],['st','ST Final']]
for(const [id,label] of productionLinks){
 add(el('links'),'button',label).onclick=()=>el(id)?.scrollIntoView({behavior:'smooth'})
}
const manualView={el,out,status,date}
function render(data,old,read,valid,onShift,view=manualView){
 const {el,out,status,date}=view,auto=view!==manualView
 const goal=auto?window.monthST(data.date.slice(0,7)):null
 const unavailable='Chưa có lịch sử biến động GMES theo ca và giờ.'
 const scope=data.shift||'All'
 const dayTeam=window.dayTeam?.(data.date)||'A',nightTeam=dayTeam==='A'?'C':'A'
 let hourlyShift=scope==='Day'?dayTeam:scope==='Night'?nightTeam:'All'
 const {kpi:k,rows,hours,date:d}=data,p=old?.kpi,prev=old?.date||previous(d)
 status.textContent=k?'':'Chưa có dữ liệu'
 const cards=add(out,'div','','cards')
 function card(title,value,note){
 let c=add(cards,'article','');add(c,'b',title);add(c,'strong',value);add(c,'small',note);return c
 }
 let A=cum(hours),B=cum(old?.hours||[]),labels=[...A.keys()]
 const slot=k&&p?labels.filter(i=>B.has(i)).pop():null
 const last=labels.at(-1),live=d===productionDay()
 const deltaLabel=v=>v==null?'—':(v>0?'▲ ':v<0?'▼ ':'＝ ')+qty(Math.abs(v))
 const output=card(auto?'PO · Plan Date · EA':live?'Hôm nay · EA':'Sản lượng · EA',qty(k?.output),deltaLabel(slot?A.get(slot)-B.get(slot):null))
 if(auto)output.querySelector('small').textContent='Gồm cả sản lượng trước 08h'
 output.title=slot?vn(prev)+' · '+hourEnd(slot)+' · '+qty(B.get(slot))+' EA':'Chưa có mốc chung'
 const st=card('Hiệu suất ST','–','')
 el('links').querySelector('.stSettings')?.remove()
 const settings=add(el('links'),'div','','stSettings')
 const mode=add(settings,'select','')
 const updateTarget=[]
 const updateGoal=()=>{
 stTarget=window.monthST(d.slice(0,7))
 for(const paint of updateTarget)paint()
 }
 if(!auto){syncGoal=updateGoal;syncGoal()}
 for(const [v,title] of [['Day','Ca ngày'],['Night','Ca đêm'],['All','Tổng']])mode.add(new Option(title,v))
 mode.ariaLabel='Ca sản xuất'
 if(auto){mode.options[0].disabled=mode.options[1].disabled=true;mode.title=unavailable}
 mode.value=scope
 st.querySelector('strong').textContent=rate(k?.eff_st)
 if(auto){
  const c=data.coverage
  st.querySelector('strong').textContent=rate(c.value)
  if(c.excluded&&c.value!=null)st.querySelector('b').textContent='ST phần khớp · Tạm tính'
  st.querySelector('small').textContent=!k?'Chưa có PO':c.failed?'Không tải được định mức ERP':
   c.excluded?qty(c.output)+' EA khớp · Loại '+qty(c.excluded)+' EA':c.value==null?'Thiếu UPH hoặc giờ làm':'Tạm tính · Plan Date'
 }else st.querySelector('small').textContent=mode.selectedOptions[0].text
 mode.onchange=()=>{stMode=mode.value;onShift?.(mode.value)}
 const weekCard=card('Tổng tuần · EA','—','Còn lại —')
 const progress=panel(out,(auto?'Đối chiếu kế hoạch · ':'Tiến độ kế hoạch ngày · ')+vn(d),'dailyProgress')
 let dailyPlan=null
 async function showProgress(){
 const loading=add(progress,'small','Đang tải Line Confirm từ NextERP…')
 let target=null
 try{
  const plan=await read(d,true,{report:'line-confirm'})
  const shifts=plan.lineConfirmByShift
  if(!shifts||![shifts.A,shifts.C].every(n=>Number.isFinite(n)&&n>=0)||Math.abs(shifts.A+shifts.C-plan.lineConfirm)>.001)throw Error('Missing shift plans')
  dailyPlan=lineConfirmTeams(shifts,dayTeam);target=scope==='Day'?dailyPlan[dayTeam]:scope==='Night'?dailyPlan[nightTeam]:plan.lineConfirm
 }catch{}
 if(!valid())return
 loading.remove()
 if(target==null)dailyPlan=null
 paintHours()
 if(auto){
  add(progress,'b','Line Confirm: '+qty(target)+' EA · Sản lượng từ 08h: —')
  add(progress,'p','Chưa có mốc 08h theo PO. Không thể tính tỷ lệ hoàn thành ca từ số lũy kế Plan Date.')
  return
 }
 const plan=productionProgress({output:k?.output,target})
 if(plan){
  const line=add(progress,'div','','pair')
  add(line,'b',qty(k.output)+' / '+qty(target)+' EA · Line Confirm')
  add(line,'b',pct(plan.percent))
  const bar=add(progress,'progress','')
  bar.max=target;bar.value=Math.min(target,k.output);bar.ariaLabel='Sản lượng so với Line Confirm'
  bar.style.cssText='width:100%;height:18px;accent-color:'+(plan.gap<=0?'#008561':'#164eaa')
  add(progress,'b',plan.gap===0?'Đạt kế hoạch':(plan.gap>0?'Còn thiếu ':'Vượt ')+qty(Math.abs(plan.gap))+' EA')
 }else add(progress,'small',k?'Chưa có Line Confirm riêng từng ca để tính tiến độ.':'Chưa có dữ liệu sản xuất ngày này.')
 if(hours.length){
  const peak=hours.reduce((best,row)=>row.output>best.output?row:best)
  add(progress,'small',' · Cao nhất khung '+peak.label+'–'+hourEnd(peak.label)+' · '+qty(peak.output)+' EA · '+hours.length+' mốc giờ có dữ liệu')
 }
 }
 showProgress()
 if(auto&&data.coverage.issues.length){
  const issues=data.coverage.issues
  const missing=issues.filter(r=>r.line==='Chưa gán Routing')
  const check=panel(out,'Đối chiếu Routing và ST','routingAudit')
  const masters=new Map()
  for(const row of missing)masters.set(row.masterLine,(masters.get(row.masterLine)||0)+row.output)
  for(const [master,n] of masters)add(check,'b',(master||'—')+' · Chưa gán Routing · '+qty(n)+' EA').style.display='block'
  const fold=add(check,'details','')
  add(fold,'summary','Xem '+issues.length+' dòng PO cần kiểm tra · '+missing.length+' thiếu Routing')
  const table=add(add(fold,'div','','scroll'),'table',''),head=add(table,'tr','')
  for(const label of ['PO','Master Line','Model','Mã hàng','EA','Routing','Cần kiểm tra','Production Plan'])add(head,'th',label)
  for(const r of issues.sort((a,b)=>b.output-a.output)){
   const tr=add(table,'tr','')
   for(const v of [r.po,r.masterLine||'—',r.model,r.itemCode||'—',qty(r.output),r.line,r.reason])add(tr,'td',v)
   const a=add(add(tr,'td',''),'a',r.plan)
   a.href='https://next.il-sungtech.com/desk/manufacturing/production-plan/'+encodeURIComponent(r.plan)
   a.target='_blank';a.rel='noopener noreferrer'
  }
 }
 const before=previousPeriod(d)
 const cutoff=live&&before.slice(-2)===d.slice(-2)?last:null
 const total=card('Lũy kế tháng · EA','–','')
 const prior=total.querySelector('small')
 async function previousMonth(){
 if(live&&!last)return null
 const [month,end]=await Promise.all([read(before,true,{period:'month'}),cutoff?read(before):null])
 return priorOutput(month,end,cutoff)
 }
 const priorResult=previousMonth().catch(()=>null)
 const overview=add(out,'div','','overview')
 const action=add(out,'div','','action')
 const alerts=panel(action,'Cảnh báo sản xuất','alerts')
 const rules=add(alerts,'small','')
 function showRules(){rules.textContent='ST dưới '+pct(stTarget)+' · Sản lượng giảm từ 10% · Tối đa 3 mục mỗi nhóm'}
 showRules();updateTarget.push(showRules)
 const alertsGrid=add(alerts,'div','','alertGrid')
 function alertGroup(title,pic,grid=alertsGrid){
 const c=add(grid,'section','')
 add(c,'h3',title);add(c,'small','PIC · '+pic)
 const body=add(c,'div','')
 return (items,msg,period,note)=>{
 body.replaceChildren()
 if(period)add(body,'small',period)
 if(!items.length&&!note)add(body,'p',msg||'Không vượt ngưỡng')
 for(let [name,info] of items.slice(0,3)){
 const item=add(body,'div','','issue')
 add(item,'b',name);add(item,'div',info,'down')
 }
 if(note)add(body,'p',note)
 }
 }
 const hourly=alertGroup('Sản lượng theo giờ','Sản xuất')
 const modelAlert=alertGroup('Model hụt sản lượng','Kế hoạch')
 const lineAlert=alertGroup('Line hụt sản lượng','Sản xuất')
 const lowST=alertGroup('Hiệu suất line','Sản xuất / LOB')
 const lowModel=alertGroup('Hiệu suất model','Kỹ thuật')
 const pricing=alertGroup('Đơn giá GMES','Kinh doanh')
 const hourlyDiff=labels.filter(h=>diff(A.get(h),B.get(h))<=-9.999).sort((i,j)=>(B.get(j)-A.get(j))-(B.get(i)-A.get(i)))
 hourly(hourlyDiff.map(h=>[hourEnd(h)+' · Lũy kế','−'+num(B.get(h)-A.get(h))+' EA · '+change(diff(A.get(h),B.get(h)))]),slot?'':'Thiếu mốc so sánh')
 const pending=data.version!==2?'Cần cập nhật API':slot?'Đang đối chiếu…':'Thiếu mốc so sánh'
 modelAlert([],pending);lineAlert([],pending)
 const risks=panel(action,'Cảnh báo Loss, OQC và lợi nhuận','riskAlerts')
 add(risks,'small','Tối đa 3 mục mỗi nhóm · Loss theo giá trị phát sinh · OQC theo số lỗi · Tổng hai ca')
 const riskGrid=add(risks,'div','','alertGrid')
 const lineLoss=alertGroup('Line có Loss cao','Sản xuất',riskGrid)
 const modelLoss=alertGroup('Model có Loss cao','Vật tư / Sản xuất',riskGrid)
 const lineNG=alertGroup('Line nhiều lỗi OQC','Chất lượng',riskGrid)
 const modelNG=alertGroup('Model nhiều lỗi OQC','Chất lượng',riskGrid)
 const negativeProfit=alertGroup('Lợi nhuận âm · 3 ngày','Tài chính',riskGrid)
 const dayLabel=vn(d)
 const profitPeriod=vn(previous(previous(d)))+' – '+dayLabel
 let riskRequest=0
 function checkRisks(){
  const ticket=++riskRequest
  const current=()=>valid()&&ticket===riskRequest
  for(const group of [lineLoss,modelLoss,lineNG,modelNG,negativeProfit])group([],'Đang kiểm tra…')
  function display(group,items,period){
   group(items||[],items?'Không phát sinh':'Chưa có dữ liệu',period)
  }
  read(d,true,{report:'pending'}).then(({pending:p})=>{
   if(!current())return
   if(p.currency!=='USD')throw Error()
   display(lineLoss,lossAlerts(p.lineDaily?.filter(row=>row.date===d)),dayLabel)
   display(modelLoss,lossAlerts(p.codes,true),p.start?vn(p.start)+' – '+dayLabel:'Lũy kế đến '+dayLabel)
  }).catch(()=>{
   if(current())for(const group of [lineLoss,modelLoss])group([],'Không tải được Pending Loss')
  })
  read(d,true,{report:'quality'}).then(({quality:q})=>{
   if(!current())return
   display(lineNG,oqcAlerts(q.rows),dayLabel)
   display(modelNG,oqcAlerts(q.models),dayLabel)
  }).catch(()=>{
   if(current())for(const group of [lineNG,modelNG])group([],'Không tải được OQC')
  })
  recentLosses(d,date=>date===d?dayRevenue():read(date,false,{report:'revenue',period:'day'}).then(r=>r.revenue),
   (date,amount)=>current()?window.actionDayProfit(date,amount):null
  ).then(({items,unknown})=>{
   if(!current())return
   const note=unknown.length?'Chưa đủ dữ liệu ngày '+unknown.join(', '):''
   negativeProfit(items,note?'':'Không có ngày lỗ',profitPeriod,note)
  })
 }
 let checked=false
 async function checkST(){
 if(checked)return
 if(data.version!==2){lowST([],'Cần cập nhật API');lowModel([],'Cần cập nhật API');return}
 checked=true
 const shift=scope
 for(const [field,display] of [['line',lowST],['model',lowModel]]){
 let issues=[],missing=0
 const names=[...new Set(rows.map(r=>r[field]).filter(Boolean))]
 for(const name of names){
 if(!valid())return
 display([],'Đang kiểm tra '+name)
 const r=await read(d,true,{shift,[field]:name}).catch(()=>null)
 if(!r||r.shift!==shift||r.kpi?.eff_st==null){missing++;continue}
 issues.push([name,r.kpi.eff_st])
 }
 const paint=()=>display(issues.filter(([,v])=>v<stTarget).sort((a,b)=>a[1]-b[1]).map(([n,v])=>[n,(shift==='All'?'Final':shift)+' · '+num(v)+'%']),!names.length?'Chưa có dữ liệu':missing?'Thiếu ST cho '+missing+' mục':'')
 paint();updateTarget.push(paint)
 }
 }
 const rev=panel(overview,'Doanh thu sản xuất · GMES','revenue')
 const revMode=add(rev,'select','')
 revMode.ariaLabel='Kỳ doanh thu'
 revMode.add(new Option('Ngày chọn','day'));revMode.add(new Option('Lũy kế tháng','month'))
 revMode.value=revenuePeriod
 const revenueBody=add(rev,'div','')
 let request=0,loaded=false
 let report
 function dayRevenue(){
 return report??=read(d,true,{report:'revenue',period:'day'}).then(r=>r.revenue).catch(e=>{report=null;throw e})
 }
 async function revenue(){
 const id=++request,period=revMode.value
 const cutoff=productionDay()
 const through=period==='month'&&d>=cutoff?previous(cutoff):d
 if(through.slice(0,7)!==d.slice(0,7)){
  revenueBody.textContent='Chưa có ngày sản xuất đã kết thúc trong tháng này (D−1).'
  pricing([],'Chưa có kỳ đã chốt')
  return
 }
 const before=period==='day'?prev:previousPeriod(through)
 revenueBody.textContent='Đang tải doanh thu…'
 pricing([],'Đang kiểm tra giá…')
 if(!data.revenueAvailable){revenueBody.textContent='Cần cập nhật hàm production trên Supabase để đọc doanh thu.';pricing([],'Chưa kết nối');return}
 try{
 const get=async day=>(await read(day,true,{report:'revenue',period})).revenue
 const a=period==='day'?await dayRevenue():await get(through),b=await get(before).catch(()=>null)
 if(!valid()||id!==request)return
 revenueBody.replaceChildren()
 const dates=add(revenueBody,'div','','key')
 const label=x=>period==='month'?'01 → '+vn(x):vn(x)
 add(dates,'b','● '+label(through));if(b)add(dates,'b','● '+label(before))
 add(dates,'span','Đơn vị triệu VND · Theo sản lượng đã ghi nhận')
 let metrics=add(revenueBody,'div','','revMetrics')
 for(const [name,v] of [['Doanh thu',num(a.amount/1e6)],['So với kỳ trước',b?change(diff(a.amount,b.amount)):'Thiếu dữ liệu'],['VND / EA',a.missing?'Thiếu giá':num(a.price)],['Sản lượng tính giá · EA',num(a.qty-a.missing)]]){
 const el=add(metrics,'div','');add(el,'small',name);add(el,'strong',v)
 }
 if(a.missing||b?.missing)add(revenueBody,'p','Doanh thu chưa đủ giá · Kỳ chọn '+num(a.missing)+' EA · Kỳ trước '+num(b?.missing)+' EA','down')
 if(period==='month'&&a.daily.length)plot(revenueBody,a.daily.map(r=>vn(r.date).slice(0,5)),[a.daily.map(r=>r.amount/1e6)])
 add(revenueBody,'h3','Doanh thu theo model')
 bars(revenueBody,a.models,b?.models||[],'model',!!b,false,'tr VND')
 const issue=a.missing?[[label(through),num(a.missing)+' EA chưa có giá']]:[]
 pricing(issue,a.qty?'Đủ giá kỳ chọn':'Chưa có sản lượng')
 }catch{if(id===request){revenueBody.textContent='Không đọc được báo cáo doanh thu GMES. Kiểm tra quyền NextERP.';pricing([],'Chưa kiểm tra được')}}
 }
 revMode.onchange=()=>{revenuePeriod=revMode.value;revenue()}
 const pulse=panel(overview,'Biến động sản lượng · Cùng mốc giờ','pulse')
 add(pulse,'p','So với ngày trước · EA lũy kế · Xanh tăng, đỏ giảm','key')
 const common=labels.filter(i=>B.has(i))
 if(!common.length)add(pulse,'small','Chưa có mốc chung')
 const maxGap=Math.max(1,...common.map(i=>Math.abs(A.get(i)-B.get(i))))
 for(const h of common){
 const v=A.get(h)-B.get(h),r=add(pulse,'div','','variance')
 add(r,'b',hourEnd(h));const t=add(r,'div',''),bar=add(t,'i','')
 bar.style.width=50*Math.abs(v)/maxGap+'%'
 bar.style[v<0?'right':'left']='50%'
 bar.style.background=v<0?'#d34550':'#05966b'
 add(r,'b',(v>0?'+':'')+num(v)+' · '+change(diff(A.get(h),B.get(h))),v<0?'down':'up')
 }
 add(overview,'small','Chi phí, lợi nhuận, giờ OT và hiệu suất MH đang chờ nguồn chi phí lương và ST chuẩn.')
 const m=panel(out,'Sản lượng lũy kế theo giờ · EA','hour')
 function key(box){
 let key=add(box,'div','','key');add(key,'b','● '+vn(d));if(p)add(key,'b','● '+vn(prev));else add(key,'span',old?'Ngày trước chưa có dữ liệu':'Không tải được ngày trước')
 return key
 }
 const switches=add(m,'div','','key')
 const chart=add(m,'div','')
 for(const [id,title] of [['All','2 ca'],['A','Ca A · '+(dayTeam==='A'?'Ngày':'Đêm')],['C','Ca C · '+(dayTeam==='C'?'Ngày':'Đêm')]]){
  const button=add(switches,'button',title)
  if(auto&&id!=='All'){button.disabled=true;button.title=unavailable}
  button.value=id
  button.onclick=()=>{if(onShift){onShift(id===dayTeam?'Day':id===nightTeam?'Night':'All');return}hourlyShift=id;paintHours()}
 }
 let chartHours=hours
 function paintHours(){
  for(const button of switches.children){
   const selected=button.value===hourlyShift
   button.setAttribute('aria-pressed',String(selected))
   button.style.cssText=selected?'background:#133d78;color:white':''
  }
  chart.replaceChildren()
  if(auto){add(chart,'small',unavailable);return}
  const legend=key(chart)
  add(legend,'span',hourlyShift===dayTeam?'08h → 20h':hourlyShift===nightTeam?'20h → 08h':'08h → 08h hôm sau')
  const teamAt=(date,label)=>{const team=window.dayTeam?.(date)||'A';return rank(label)<12?team:team==='A'?'C':'A'}
  const selected=r=>hourlyShift==='All'||teamAt(d,r.label)===hourlyShift
  const a=cum(chartHours.filter(selected)),b=cum((old?.hours||[]).filter(r=>hourlyShift==='All'||teamAt(prev,r.label)===hourlyShift))
  const actualLabels=[...a.keys()],common=actualLabels.filter(l=>b.has(l)).at(-1)
  // Retain meal slots even when ERP omits hours without output.
  const start=hourlyShift===nightTeam?12:0
  const byHour=new Map(actualLabels.map(l=>[rank(l),l]))
  const ls=actualLabels.length?Array.from({length:rank(actualLabels.at(-1))-start+1},(_,i)=>
   byHour.get(start+i)??String((start+i+8)%24).padStart(2,'0')+(actualLabels[0].includes(':')?':00':'h')):[]
  const goals=dailyPlan?hourlyGoals({A:dailyPlan[dayTeam],C:dailyPlan[nightTeam]},ls,hourlyShift==='All'?'All':hourlyShift===dayTeam?'A':'C',scheduledMinutes):[]
  if(goals.length)add(legend,'strong','┄ Line Confirm · Ca A '+qty(dailyPlan.A)+' · Ca C '+qty(dailyPlan.C)+' EA · phân bổ theo phút làm việc').style.color='#ac5500'
  else add(legend,'span','Chưa có Line Confirm riêng từng ca.')
  plot(chart,ls.map(hourEnd),[ls.map(i=>a.get(i)),ls.map(i=>b.get(i))],'',goals)
  const latest=actualLabels.at(-1)
  if(latest)add(chart,'div','Lũy kế đến '+hourEnd(latest)+' · '+qty(a.get(latest))+' EA').style.fontWeight='bold'
  if(common){
   const delta=a.get(common)-b.get(common)
   add(chart,'div','So sánh đến '+hourEnd(common)+' · '+qty(a.get(common))+' / '+qty(b.get(common))+' EA · '+(delta>0?'+':'')+qty(delta)+' EA so với '+vn(prev))
  }
  if(goals.length){
   const end=ls.at(-1),gap=goals.at(-1)-a.get(end)
   add(chart,'div','Line Confirm đến '+hourEnd(end)+' · '+qty(goals.at(-1))+' EA · '+(gap===0?'Đạt Line Confirm':(gap>0?'Còn thiếu ':'Vượt ')+qty(Math.abs(gap))+' EA')).style.color=gap>0?'#ac5500':'#008561'
  }
 }
 paintHours()
 if(data.forecastAvailable){
 const fc=panel(out,'Sản lượng tuần (EA)','forecast')
 const info=add(fc,'div','Đang tải…','key')
 const monday=Date.parse(d)-((new Date(d).getUTCDay()+6)%7)*86400000
 const weekDates=Array.from({length:7},(_,i)=>iso(monday+i*86400000))
 async function loadWeek(){
 const res=await read(d,true,{report:'forecast'}).catch(()=>null)
 if(!valid())return
 const f=window.dashboardWeek(res?.forecast)
 const calendar=f?.days??weekDates.map(day=>({day,qty:null}))
 const actual=await Promise.all(calendar.map(async x=>{
 const r=x.day===d?data:x.day===prev&&old?old:await read(x.day,true).catch(()=>null)
 return r?r.kpi?.output??null:undefined
 }))
 if(!valid())return
 const complete=actual.every((v,i)=>calendar[i].day>d||v!==undefined)&&actual.some((v,i)=>calendar[i].day<=d&&Number.isFinite(v))
 const done=actual.reduce((n,v,i)=>n+(calendar[i].day<=d?v??0:0),0)
 const target=scope==='All'?f?.total:null
 if(f)info.title=f.source?'BCD · '+vn(f.source):'Kế hoạch GMES'
 const remaining=target!=null&&complete?target-done:null
 weekCard.querySelector('strong').textContent=complete?qty(done):'—'
 weekCard.querySelector('small').textContent=remaining==null?'Còn lại —':(remaining<0?'Vượt ':'Còn lại ')+qty(Math.abs(remaining))
 weekCard.title='Thực tế đến '+vn(d)+' · Kế hoạch '+qty(target)+' EA'
 info.textContent=(scope==='All'?'Kế hoạch tuần · ':'Kế hoạch planner 2 ca · ')+(f?qty(scope==='All'?target:f.total)+' EA'+(f.draft?' · Chưa chốt':''):res?'Chưa có kế hoạch':'Lỗi tải kế hoạch')
 add(info,'b','● Kế hoạch')
 add(info,'b','● Thực tế')
 const wrap=add(fc,'div','','scroll'),strip=add(wrap,'div','')
 strip.className='weekChart'
 const peak=Math.max(1,...[...actual,...calendar.map(x=>x.qty)].filter(Number.isFinite))
 calendar.forEach((x,i)=>{
  const cell=add(strip,'button','')
  cell.style.cssText='min-width:0;padding:8px 1px;background:'+(x.day===d?'#eaf3ff':'transparent')+';border:0'
  cell.onclick=()=>{date.value=x.day;date.dispatchEvent(new Event('change'))}
  const pair=add(cell,'div','')
  pair.className='weekPair'
  for(const [v,color] of [[scope==='All'?x.qty:null,'#164eaa'],[actual[i],'#008561']]){
   const bar=add(pair,'div','')
   bar.style.color=color
   add(bar,'span',v===undefined?'Lỗi':Number.isFinite(v)?qty(v):'—')
   add(bar,'i','').style.setProperty('--ratio',Number.isFinite(v)?v/peak:0)
  }
  add(cell,'b',vn(x.day).slice(0,5))
 })
 }
 loadWeek()
 }
 const ticker=add(out,'div','','ticker')
 out.insertBefore(ticker,m)
 ticker.tabIndex=0
 const summary=add(ticker,'small',auto?'GMES · Lũy kế theo Plan Date, gồm cả PO chạy trước ngày · Tự cập nhật mỗi phút':!slot?'Không có mốc giờ chung':data.version!==2?'Cần cập nhật API để lọc theo giờ':'Đang đối chiếu từng line theo ca…')
 const grid=add(out,'div','','panels'),panels=[]
 for(let [field,title] of [['model','model'],['line','line']]){
 const box=panel(grid,'Sản lượng theo '+title,field+'s')
 const legend=key(box),note=add(legend,'span','')
 const body=add(box,'div','')
 if(p){
 const full=add(box,'details','')
 add(full,'summary','Tổng ngày '+vn(prev)+' · '+qty(p.output)+' EA')
 bars(full,old.rows,[],field,false)
 }
 panels.push({field,note,body,legend})
 }
 function unpaired(message){
 for(const {field,note,body,legend} of panels){
 body.replaceChildren()
 body.closest('article').querySelector('h2').textContent='Sản lượng theo '+field+(auto&&field==='line'?' (Routing)':'')
 if(p)legend.querySelector('b+b').hidden=true
 note.textContent=message
 if(k)bars(body,rows,[],field,false)
 }
 }
 const memo=new Map()
 async function sync(){
 const h=slot
 ticker.replaceChildren(summary)
 summary.className=""
 const cutoff=rank(h)
 for(const {body,note,legend} of panels){
 legend.querySelector('b+b').hidden=false
 body.replaceChildren()
 note.textContent='Đang đối chiếu đến '+hourEnd(h)+'…'
 }
 modelAlert([],pending);lineAlert([],pending)
 try{
 const checks=await Promise.allSettled(panels.map(async({field})=>{
 const result=[]
 for(const day of [data,old]){
 const names=[...new Set(day.rows.filter(r=>r.output).map(r=>r[field]))]
 const items=[],done=day.hours.every(x=>rank(x.label)<=cutoff)
 const sum=arr=>arr.reduce((n,r)=>n+r.output,0)
 for(const name of names){
 if(!valid())return
 if(!name||name==='All')throw Error()
 let qty
 if(done&&(field!=='line'||cutoff<12)){
  qty=sum(day.rows.filter(r=>r[field]===name))
  if(field==='line')memo.set(JSON.stringify([day.date,field,name]),[{label:h,output:qty}])
 }
 else{
 const key=JSON.stringify([day.date,field,name])
 summary.textContent='Đang đối chiếu '+name+' · '+hourEnd(h)
 if(!memo.has(key)){
 const filtered=await read(day.date,true,{[field]:name})
 if(filtered.rows.some(r=>r[field]!==name)||sum(filtered.hours)!==sum(day.rows.filter(r=>r[field]===name)))throw Error()
 memo.set(key,filtered.hours)
 }
 qty=sum(memo.get(key).filter(x=>rank(x.label)<=cutoff))
 }
 if(qty)items.push({[field]:name,output:qty})
 }
 if(sum(items)!==sum(day.hours.filter(x=>rank(x.label)<=cutoff)))throw Error()
 result.push(items)
 }
 return result
 }))
 if(!valid())return
 if(checks.some(r=>r.status==="rejected"))throw Error()
 const values=checks.map(r=>r.value)
 const gaps=[]
 panels.forEach(({field,note,body},i)=>{
 const [a,b]=values[i]
 body.closest('article').querySelector('h2').textContent='Sản lượng theo '+field+(auto&&field==='line'?' (Routing)':'')+' · '+a.length
 note.textContent='Đến '+hourEnd(h)
 body.replaceChildren()
 bars(body,a,b,field,true,true)
 const losses=b.map(x=>[x[field],x.output-(a.find(y=>y[field]===x[field])?.output||0),x.output]).filter(x=>x[1]>=x[2]*.1).sort((x,y)=>y[1]-x[1])
 ;(field==='model'?modelAlert:lineAlert)(losses.map(([name,lost,base])=>[name,hourEnd(h)+' · −'+num(lost)+' EA · '+pct(lost*100/base)]))
 if(field==='line'){
  const names=new Set([...a,...b].map(x=>x.line))
  for(const shift of ['A','C']){
   if(scope!=='All'&&(scope==='Day'?dayTeam:nightTeam)!==shift)continue
   if(shift===nightTeam&&cutoff<12)continue
   if(![data,old].every(day=>day.hours.some(r=>rank(r.label)<=cutoff&&(rank(r.label)<12?(window.dayTeam?.(day.date)||'A'):((window.dayTeam?.(day.date)||'A')==='A'?'C':'A'))===shift))){
    gaps.push('Ca '+shift+': Thiếu dữ liệu so sánh')
    continue
   }
   const losses=[]
   for(const name of names){
    const amount=day=>(memo.get(JSON.stringify([day.date,field,name]))||[]).reduce((n,r)=>{
     const t=rank(r.label)
     return n+(t<=cutoff&&(t<12?(window.dayTeam?.(day.date)||'A'):((window.dayTeam?.(day.date)||'A')==='A'?'C':'A'))===shift?r.output:0)
    },0)
    const lost=amount(old)-amount(data)
    if(lost>0)losses.push({name,lost})
   }
   gaps.push('Ca '+shift+': '+(losses.length?losses.sort((a,b)=>b.lost-a.lost).map(x=>'▼ '+x.name+' −'+num(x.lost)+' EA').join('　 '):'Không có line hụt'))
  }
 }
 })
 summary.textContent=gaps.join('　　 •　　 ')
 if(gaps.length){
 summary.className='tickerItem'
 ticker.style.setProperty('--speed',Math.max(13,summary.textContent.length/8)+'s')
 const copy=summary.cloneNode(true);copy.setAttribute('aria-hidden','true');ticker.append(copy)
 }
 }catch{modelAlert([],"Chưa khớp dữ liệu");lineAlert([],"Chưa khớp dữ liệu");unpaired("Chỉ hiển thị ngày chọn");memo.clear();summary.textContent='Dữ liệu chưa khớp hoặc tải chưa đủ. Nhấn Cập nhật để thử lại.'}
 }
 if(!auto)showPage=tab=>{
 if(!valid())return
 if(tab!=='production'&&!loaded){loaded=true;revenue()}
 if(tab==='action'){checkST();checkRisks()}
 }
 if(slot&&data.version===2)sync()
 else unpaired(auto?'Lũy kế theo Plan Date':summary.textContent)
 if(!auto)showPage(host.dataset.view)
 let month=panel(out,'Sản lượng lũy kế · '+vn(d).slice(3),'month'),msg=add(month,'p','Đang tổng hợp…')
 let days=[data],cursor=d,failed=false
 async function collect(){
 while(cursor.slice(-2)!=='01'&&valid()){
 cursor=previous(cursor)
 let r=cursor===prev&&(old||!auto)?old:await read(cursor,cursor>=productionDay()).catch(()=>null)
 if(!valid())return
 if(!r){failed=true;break}
 days.unshift(r)
 msg.textContent='Đang tổng hợp · '+days.length+' / '+Number(d.slice(-2))+' ngày'
 }
 if(!valid())return
 if(failed){prior.textContent='Chưa đủ dữ liệu';msg.textContent='Chưa tải đủ dữ liệu tháng. Nhấn Cập nhật để thử lại.';return}
 let active=days.filter(r=>r.kpi),acc=0,values=active.map(r=>acc+=r.kpi.output)
 total.querySelector('strong').textContent=active.length?qty(acc):'–'
 priorResult.then(value=>{
 if(!valid())return
 prior.textContent=deltaLabel(value!=null&&active.length?acc-value:null)
 total.title=vn(before)+(cutoff?' · '+hourEnd(cutoff):'')+' · '+qty(value)+' EA'
 })
 msg.remove()
 let dates=active.map(r=>vn(r.date).slice(0,5))
 const plots=add(month,'div','','compactPlots')
 const left=add(plots,'div',''),right=panel(out,'Hiệu suất ST · '+vn(d).slice(3),'dailyST')
 add(add(left,'div','','heading'),'b','Lũy kế · EA');plot(left,dates,[values])
 left.querySelector('.scroll')?.scrollTo({left:99999})
 const closed=active.filter(r=>r.date<productionDay()&&Number.isFinite(r.kpi.eff_st)).map(r=>({date:r.date,v:r.kpi.eff_st}))
 const sortRow=add(right,'div','','heading'),caption=add(sortRow,'b','')
 const chart=add(right,'div','')
 function daily(){
 caption.textContent='ST Final · '+pct((goal??stTarget))
 const sorted=closed
 chart.replaceChildren()
 plot(chart,sorted.map(r=>vn(r.date).slice(0,5)),[sorted.map(r=>r.v)],'%',[],goal??stTarget)
 }
 daily();updateTarget.push(daily)
 if(data.version!==2)return
 const analysis=add(out,'div','','panels')
 out.insertBefore(analysis,m.nextSibling)
 const rankBox=panel(analysis,'Ranking ST theo model','st')
 add(rankBox,'small','01 → '+vn(d)+' · Đỏ <50% · Vàng dưới mục tiêu · Xanh đạt mục tiêu')
 const heat=panel(analysis,'Heatmap ST theo line và khung giờ','stHeat')
 const heatBody=add(heat,'div','','scroll')
 add(heat,'small','Đỏ <40% · Vàng 40–49% · Xanh nhạt 50–59% · Xanh đậm ≥60%')
 async function heatmap(){
 const table=add(heatBody,'table','')
 const header=add(table,'tr','');add(header,'th','Line')
 const hourRanks=Array.from({length:24},(_,i)=>i).filter(i=>scope==='All'||(i<12?'Day':'Night')===scope)
 const labels=hourRanks.map(i=>String((i+8)%24).padStart(2,'0')+'h')
 for(const label of labels)add(header,'th',label)
 for(const line of [...new Set(rows.map(r=>r.line).filter(Boolean))].sort()){
  const result=await read(d,true,{line}).catch(()=>null)
  if(!valid())return
  const tr=add(table,'tr','');add(tr,'th',line)
  for(const i of hourRanks){
   const value=result?.hours.find(h=>rank(h.label)===i)?.eff_st
   const td=add(tr,'td',Number.isFinite(value)?pct(value):'—')
   if(Number.isFinite(value)){
    td.style.background=value<40?'#d35353':value<50?'#f2d38b':value<60?'#a8cbbb':'#21866d'
    td.style.color=value<40||value>=60?'white':'#183b37'
   }
  }
 }
 }
 if(auto){
  add(heat,'small',unavailable)
  for(const pane of [rankBox,right])add(pane,'small','ST tạm tính theo Plan Date · — khi không đủ UPH 100% và giờ làm việc khớp Routing, model.')
 }else heatmap()
 const btn=add(rankBox,'button',''),list=add(rankBox,'div','')
 const names=active.flatMap(day=>day.rows.map(r=>r.model)).filter(Boolean)
 const models=auto?[...new Map(names.map(m=>[modelKey(m),m])).values()]:[...new Set(names)]
 let results=[]
 function paint(){
 list.replaceChildren()
 const max=Math.max(100,...results.map(r=>r.v||0))
 let pos=0
 for(const {model,v,err} of results.sort(byST)){
 const row=add(list,'div','','pair')
 add(row,'b',(v==null?'':(++pos)+'. ')+model);add(row,'b',err?'Lỗi tải':rate(v))
 const bar=add(add(list,'div','','track'),'i','')
 bar.style.width=(v||0)*100/max+'%';bar.style.background=v>=(goal??stTarget)?'#008561':v<50?'#cf5353':'#d5a03f'
 }
 if(!models.length)add(list,'small','Chưa có model')
 if(!btn.disabled)btn.textContent='↻ ST · '+pct((goal??stTarget))
 }
 updateTarget.push(paint)
 btn.onclick=async()=>{
 btn.disabled=true
 if(auto){
  results=models.map(model=>({model,v:view.modelST(model)}))
  btn.hidden=true;paint();return
 }
 const next=[]
 for(const model of models){
 if(!valid())return
 btn.textContent='Đang tải '+(next.length+1)+' / '+models.length
 const r=await read(d,true,{model,period:'month'}).catch(()=>null)
 const ok=r&&r.start===d.slice(0,8)+'01'&&r.rows.every(x=>x.model===model)
 next.push({model,v:ok?r.kpi?.eff_st:null,err:!ok})
 }
 if(!valid())return
 results=next;btn.disabled=false;paint()
 }
 btn.onclick()
 }
 collect()
 return latest=>{chartHours=latest;paintHours()}
}
// Keep navigation independent from the manual report's date, filters and requests.
window.mountGmesOverview=(container,read)=>{
 const shadow=container.attachShadow({mode:'open'})
 container.dataset.view='production'
 shadow.append(document.getElementById('production').content.cloneNode(true))
 const get=id=>shadow.getElementById(id)
 const input=get('date'),message=get('status'),results=get('results'),links=get('links')
 const view={out:results,el:get,date:input,status:message}
 get('filters').hidden=false
 input.value=productionDay()
 input.oninput=()=>{follow=false}
 input.max=iso(Date.parse(today())+31*86400000)
 for(const [id,label] of productionLinks)add(links,'button',label).onclick=()=>get(id)?.scrollIntoView({behavior:'smooth'})
 const audit=add(shadow,'details','')
 add(audit,'summary','Đối chiếu Production Plan · PO, line và model')
 const lookup=add(audit,'button','Xem ngày của MFG-PP-2026-00602')
 const detail=add(audit,'div','')
 let timer,revision=0,follow=true,lastRead='',busy=false,closed=false
 const visible=()=>!closed&&container.isConnected&&!container.hidden
 function details(rows){
  const filters=add(detail,'div','','key')
  const selects=['line','model'].map(field=>{
   const select=add(filters,'select','')
   select.ariaLabel=field
   select.add(new Option('Tất cả '+field,''))
   for(const v of [...new Set(rows.map(r=>r[field]))].sort())select.add(new Option(v,v))
   return select
  })
  const summary=add(detail,'p',''),wrap=add(detail,'div','','scroll')
  const paint=()=>{
   const filtered=rows.filter(r=>(!selects[0].value||r.line===selects[0].value)&&(!selects[1].value||r.model===selects[1].value))
   summary.textContent=filtered.length+' PO · '+qty(filtered.reduce((n,r)=>n+r.output,0))+' EA · '+qty(filtered.reduce((n,r)=>n+(r.revenue??0),0))+' đ'+(filtered.some(r=>r.revenue==null)?' (thiếu giá)':'')
   wrap.replaceChildren()
   const table=add(wrap,'table',''),header=add(table,'tr','')
   for(const label of ['Production Plan','PO','Master Line','Line (Routing)','Model','Kế hoạch','Thực tế','Còn lại'])add(header,'th',label)
   for(const r of filtered){
    const tr=add(table,'tr',''),link=add(add(tr,'td',''),'a',r.plan)
    link.href='https://next.il-sungtech.com/desk/manufacturing/production-plan/'+encodeURIComponent(r.plan)
    link.target='_blank';link.rel='noopener noreferrer'
    for(const value of [r.po,r.masterLine||'—',r.line,r.model,qty(r.target),qty(r.output),qty(r.target-r.output)])add(tr,'td',value)
   }
  }
  selects.forEach(s=>s.onchange=paint);paint()
 }
 async function refresh(reset=false){
  clearTimeout(timer)
  if(!visible())return
  if(follow&&input.value!==productionDay()){input.value=productionDay();reset=true}
  const d=input.value,ticket=++revision,valid=()=>visible()&&ticket===revision
  if(reset){results.replaceChildren();detail.replaceChildren();links.hidden=true;lastRead=''}
  if(!d||!input.validity.valid){message.textContent='Chọn ngày hợp lệ';busy=false;return}
  busy=true
  if(!lastRead)message.textContent='Đang đọc GMES…'
  try{
   const sunday=iso(Date.parse(d)+(7-(new Date(d).getUTCDay()||7))*86400000)
   const [{auto:month},week]=await Promise.all([
    read(d,true,{report:'auto',scope:'month'}),
    read(sunday,true,{report:'auto',scope:'week'}).then(r=>r.auto).catch(()=>null)
   ])
   if(!valid())return
   const getDay=planReader(read,d,month,week)
   const current=await getDay(d)
   const prev=[...month.rows,...(week?.rows||[]).filter(r=>r.date<month.start)].reduce((best,r)=>r.date<d&&r.date>best&&r.target>0?r.date:best,'')
   const old=prev?await getDay(prev):null
   if(!valid())return
   const auditOpen=get('routingAudit')?.querySelector('details')?.open
   const saved=[...detail.querySelectorAll('select')].map(s=>s.value)
   const offsets=[...results.querySelectorAll('.scroll')].map(s=>s.scrollLeft)
   results.replaceChildren();links.hidden=false
   view.modelST=model=>finalST(month.rows.filter(r=>modelKey(r.model)===modelKey(model)),month.standards?.filter(r=>modelKey(r.model)===modelKey(model)))
   render(current,old,getDay,valid,null,view)
   if(auditOpen)get('routingAudit')?.querySelector('details')?.setAttribute('open','')
   detail.replaceChildren();details(current.rows)
   detail.querySelectorAll('select').forEach((s,i)=>{if(saved[i]){s.value=saved[i];if(s.selectedIndex<0)s.selectedIndex=0;s.onchange()}})
   results.querySelectorAll('.scroll').forEach((s,i)=>{if(offsets[i])s.scrollLeft=offsets[i]})
   lastRead='GMES · Plan Date · '+new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})
   message.textContent=lastRead+(current.kpi?'':' · Chưa có PO')
  }catch{
   if(valid())message.textContent=lastRead?'Chưa cập nhật được · Giữ số liệu '+lastRead:'Chưa đọc được GMES. Bấm Cập nhật để thử lại.'
  }finally{
   if(valid()){busy=false;if(!document.hidden)timer=setTimeout(poll,60000)}
  }
 }
 function poll(){
  clearTimeout(timer)
  if(!visible()||document.hidden||busy)return
  if(shadow.fullscreenElement||shadow.querySelector('.focus')){timer=setTimeout(poll,5000);return}
  refresh()
 }
 lookup.onclick=async()=>{
  lookup.disabled=true
  const ticket=revision
  try{
   const {auto}=await read(productionDay(),true,{report:'auto',scope:'document'})
   if(visible()&&ticket===revision){input.value=auto.end;follow=false;refresh(true)}
  }catch{if(visible()&&ticket===revision)message.textContent='Chưa đọc được chứng từ. '+lastRead}
  finally{lookup.disabled=false}
 }
 get('today').onclick=()=>{follow=true;input.value=productionDay();refresh(true)}
 get('refresh').onclick=()=>refresh()
 input.onchange=()=>{follow=input.value===productionDay();input.blur();refresh(true)}
 document.addEventListener('visibilitychange',poll)
 refresh()
 return ()=>{closed=true;clearTimeout(timer);document.removeEventListener('visibilitychange',poll)}
}

async function main(){
 let {url,publishableKey}=await (await fetch('./config.json',{cache:'no-store'})).json()
 if(!url||!publishableKey){status.textContent='Đang thiết lập kết nối. Dữ liệu nội bộ chưa được mở.';return}
 const client=createClient(url,publishableKey,{auth:{detectSessionInUrl:false,flowType:'pkce',storage:sessionStorage,storageKey:'ils-executive'}})
 const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1))
 const code=query.get('code'), failure=query.get('error')||hash.get('error')
 let notice=sessionStorage.getItem('ils-pending')?'Chưa nhận được xác nhận từ Google. Hãy thử lại trong cùng tab.':''
 sessionStorage.removeItem('ils-pending')
 if(code||failure||hash.has('access_token')){
 history.replaceState(null,'',location.pathname)
 if(failure)notice=failure==='access_denied'?'Google chưa cấp quyền hoặc bạn đã hủy đăng nhập.':'Supabase không hoàn tất xác thực Google. Kiểm tra nhật ký Auth.'
 else if(!code||!sessionStorage.getItem('ils-executive-code-verifier')&&!query.has('sb_flow_id'))notice='Thiếu mã xác minh. Hãy đăng nhập lại trong cùng tab.'
 else {
 status.textContent='Đang xác nhận phiên Google…'
 try{
 const {error}=await client.auth.exchangeCodeForSession(code,{flowId:query.get('sb_flow_id')||undefined})
 notice=error?'Không tạo được phiên đăng nhập. Hãy thử lại trong cùng tab.':''
 }catch{notice='Không kết nối được Supabase khi xác nhận đăng nhập.'}
 }
 }
 let refreshProduction=()=>{}
 let seq=0,cache=new Map(),controller,followDay=true
 async function load(){
 let id=++seq
 retry.hidden=true
 controller?.abort()
 controller=new AbortController()
 const signal=controller.signal
 date.max=iso(Date.parse(today())+31*86400000)
 refreshProduction=activate=showPage=()=>{};el('links').hidden=true
 out.replaceChildren();status.textContent='Đang đọc ERPNext…'
 try{
 const {data:{session}}=await client.auth.getSession()
 if(id!==seq)return
 el('login').hidden=!!session;el('logout').hidden=!session;el('filters').hidden=!session||document.body.classList.contains("locked")
 if(!session){
 window.lockDashboard()
 el('login').disabled=true
 status.textContent='Đang kiểm tra đăng nhập Google…'
 const settings=await fetch(url+'/auth/v1/settings',{headers:{apikey:publishableKey},cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(!settings.ok)throw Error()
 const enabled=(await settings.json()).external?.google===true
 if(id!==seq)return
 if(!enabled){status.textContent='Đang thiết lập đăng nhập Google. Dữ liệu nội bộ chưa được mở.';return}
 el('login').disabled=false
 status.textContent=notice||'Dành cho tài khoản Google đã được phê duyệt';return}
 status.textContent='Đã đăng nhập · Đang kiểm tra quyền xem báo cáo…'
 const d=date.value
 if(!d||!date.validity.valid){status.textContent='Chọn ngày hợp lệ';return}
 const valid=()=>id===seq&&date.value===d
 const responseMemo=new Map(),inflight=new Map()
 function read(day,force=false,filter=null){
  const key=JSON.stringify([day,filter]),entry=responseMemo.get(key)
  const ttl=filter?.report&&filter.report!=='line-confirm'?900000:3600000
  if(!force&&entry&&Date.now()-entry.at<ttl)return Promise.resolve(entry.value)
  if(inflight.has(key))return inflight.get(key)
  const task=fetchReport(day,force,filter).then(value=>{responseMemo.set(key,{at:Date.now(),value});return value}).finally(()=>inflight.delete(key))
  inflight.set(key,task);return task
 }
 async function fetchReport(day,force=false,filter=null){
 const cached=!filter&&cache.get(day)
 if(!force&&cached&&Date.now()-cached.time<600000)return cached.value
 const res=await fetch(url+'/functions/v1/production?date='+encodeURIComponent(day)+(filter?'&'+new URLSearchParams(filter):''),{headers:{apikey:publishableKey,Authorization:'Bearer '+(await client.auth.getSession()).data.session?.access_token},cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(32000)])})
 if(!res.ok){
 const error=await res.json().catch(()=>({}))
 throw Object.assign(Error(),{status:res.status,code:/^PENDING_[A-Z_0-9]{1,40}$/.test(error.code)?error.code:null,pendingPeriod:error.pendingPeriod})
 }
 const value=await res.json()
 if(['quality','pending','manpower'].includes(filter?.report)){
 if(value.date!==day||value[filter.report]?.date!==day)throw Error('Invalid operations response')
 return value
 }
 if(filter?.report==='revenue'){if(value.date!==day||!value.revenue)throw Error();return value}
 if(filter?.report==='line-confirm'){if(value.date!==day||!Number.isFinite(value.lineConfirm)||value.lineConfirm<0)throw Error();return value}
 if(filter?.report==='auto'){if(value.date!==day||!Array.isArray(value.auto?.rows))throw Error('Invalid plan');return value}
 if(filter?.report==='forecast'){
 if(value.date!==day||!('forecast' in value))throw Error()
 return value
 }
 if(filter&&!filter.shift&&value.version!==2||value.date!==day||!Array.isArray(value.hours)||!Array.isArray(value.rows))throw Error()
 if(!value.kpi&&value.hours.length){
 const output=value.hours.reduce((s,x)=>s+x.output,0)
 if(output>0&&output===value.rows.reduce((s,x)=>s+x.output,0))value.kpi={output}
 }
 if(valid()&&!filter)cache.set(day,{time:Date.now(),value})
 return value
 }
 const data=await read(d,true)
 if(!valid())return
 let started=false,shiftRevision=0,displayed=null,updateHours
 const readShift=shift=>read(d,true,shift==='All'?null:{shift})
 async function renderShift(shift,fresh){
  stMode=shift
  const ticket=++shiftRevision,stillValid=()=>valid()&&ticket===shiftRevision
  displayed=null;updateHours=null
  out.replaceChildren();status.textContent='Đang tải '+({All:'tổng hai ca',Day:'ca ngày',Night:'ca đêm'})[shift]+'…'
  el('links').querySelector('.stSettings')?.remove()
  const scopedRead=(day,force=false,filter=null)=>read(day,force,filter?.report?filter:{...filter,shift})
  try{
   const [current,compareDay]=await Promise.all([fresh??readShift(shift),previousPlannedDay(d,read)])
   const old=compareDay?await scopedRead(compareDay,false).catch(()=>null):null
   if(!stillValid())return
   if(shift!=='All'&&current.shift!==shift)throw Error('Wrong shift')
   out.replaceChildren();el('links').hidden=false
   updateHours=render({...current,shift},old,scopedRead,stillValid,renderShift)
   displayed=current
  }catch{if(stillValid())status.textContent='Không tải được dữ liệu ca đã chọn. Bấm Cập nhật để thử lại.'}
 }
 refreshProduction=async()=>{
  if(!valid()||host.hidden||host.dataset.view!=='production')return
  if(followDay&&d!==productionDay()){date.value=productionDay();return load()}
  const ticket=shiftRevision
  const active=()=>valid()&&ticket===shiftRevision&&!host.hidden&&host.dataset.view==='production'
  try{
   const current=await readShift(stMode)
   if(!active())return
   const expanded=root.fullscreenElement||root.querySelector('.focus')
   if(expanded){
    if(expanded.id==='hour')updateHours?.(current.hours)
    return
   }
   if(JSON.stringify(displayed)===JSON.stringify(current)){
    status.textContent=current.kpi?'':'Chưa có dữ liệu'
    return
   }
   await renderShift(stMode,current)
  }catch{
   if(active())status.textContent='Chưa cập nhật được sản lượng. Đang giữ số liệu lần trước.'
  }
 }
 activate=async section=>{
  host.dataset.view=section
  if(section==='production'&&followDay&&d!==productionDay()){date.value=productionDay();return load()}
  if(started){
   syncGoal();showPage(section)
   if(section==='production')await refreshProduction()
   return
  }
  started=true
  const shift=stMode==='Auto'?'All':stMode
  await renderShift(shift,section==='action'&&shift==='All'?data:null)
 }
 el("filters").hidden=false
 status.textContent=data.kpi?"":"Chưa có dữ liệu"
 const verified=await client.auth.getUser().then(r=>r.data.user).catch(()=>null)
 if(!valid())return
 const emailBytes=new TextEncoder().encode(verified?.email?.trim().toLowerCase()||'')
 const digest=await crypto.subtle.digest('SHA-256',emailBytes)
 if(!valid())return
 const canEdit=verified?.id===session.user.id&&!!verified.email_confirmed_at&&
 Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')==='19d42ae5ff6c6c040e7b68a4477df6d416e796c1c9aa78f413e2b600f50ea117'
 const sync=async args=>{
  if((await client.auth.getSession()).data.session?.user?.id!==session.user.id)throw Error('session')
  const {data,error}=await client.rpc('ils_dashboard_sync',args).abortSignal(AbortSignal.timeout(12000))
  if(error)throw error
  return data
 }
 const remote=await sync({}).catch(()=>null)
 if(!valid())return
 window.openDashboard(session.user.id,read,data,section=>activate(section),()=>stTarget,(a,b)=>{
 const current=cum(a.hours),prior=cum(b?.hours||[])
 const h=[...current.keys()].filter(h=>prior.has(h)).at(-1)
 return h?diff(current.get(h),prior.get(h)):null
 },canEdit,remote,sync)
 }catch(e){if(id===seq){out.replaceChildren();cache.clear();window.lockDashboard();retry.hidden=false;status.textContent=({401:'Phiên đăng nhập đã hết hạn',403:'Tài khoản chưa được cấp quyền',404:'Đã đăng nhập · API sản xuất chưa sẵn sàng',502:'NextERP chưa trả về báo cáo hợp lệ. Kiểm tra quyền đọc và khóa ERP.',503:'Chưa cấu hình đủ khóa ERP'})[e.status]||'Không tải được báo cáo. Vui lòng thử lại.'}}

 }
 retry.onclick=load
 el('login').onclick=async()=>{
 el('login').disabled=true
 status.textContent='Đang chuyển sang Google…'
 try{
 sessionStorage.setItem('ils-pending','1')
 const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('./',location.href).href,queryParams:{prompt:'select_account'}}})
 if(error)throw error
 }catch{el('login').disabled=false;status.textContent='Không mở được Google. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.'}
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 el('logout').onclick=async()=>{window.lockDashboard();seq++;controller?.abort();cache.clear();out.replaceChildren();await client.auth.signOut({scope:'local'});location.reload()}
 el('today').onclick=()=>{followDay=true;date.value=productionDay();load()}
 date.onchange=()=>{followDay=date.value===productionDay();load()}
 el('refresh').onclick=()=>{cache.clear();load()}
 await load()
 function pollProduction(){
  if(document.hidden||host.hidden||host.dataset.view!=='production'||root.activeElement===date)return
  if(followDay||date.value===productionDay())refreshProduction()
 }
 setInterval(pollProduction,5*60*1000)
 document.addEventListener('visibilitychange',pollProduction)
 root.addEventListener('fullscreenchange',()=>{if(!root.fullscreenElement)pollProduction()})
 setInterval(()=>{
 date.max=iso(Date.parse(today())+31*86400000)
 if(host.dataset.view==='production'||document.hidden||host.hidden||root.activeElement?.closest('.stSettings,#date')||document.fullscreenElement||root.querySelector('.focus,details[open],#st button:disabled'))return
 if(followDay)date.value=productionDay()
 if(date.value>=productionDay())load()
 },3600000)
}
main().catch(()=>status.textContent='Cần kiểm tra cấu hình đăng nhập.')
